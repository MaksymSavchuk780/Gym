from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from app.models.users import db, UserRole, Client
from app.models.programs import TrainingProgram, ProgramExercise, ClientProgram, WorkoutLog, DifficultyLevel, ProgramStatus
from app.routes.users import roles_required

programs_bp = Blueprint('programs', __name__, url_prefix='/api')

# ========================================================
# BE-9: КЕРУВАННЯ ПРОГРАМАМИ ТРЕНУВАНЬ (GET/POST)
# ========================================================
@programs_bp.route('/training-programs', methods=['GET', 'POST'])
@jwt_required()
def handle_programs():
    claims = get_jwt()
    current_user_id = int(get_jwt_identity())
    
    if request.method == 'GET':
        # Адмін бачить усі, тренер — лише свої (created_by)
        if claims.get("role") == UserRole.admin.value:
            programs = TrainingProgram.query.all()
        else:
            from app.models.users import Trainer
            trainer = Trainer.query.filter_by(user_id=current_user_id).first()
            programs = TrainingProgram.query.filter_by(created_by=trainer.id).all() if trainer else []
            
        output = []
        for p in programs:
            output.append({"id": p.id, "name": p.name, "difficulty_level": p.difficulty_level.value})
        return jsonify(output), 200

    if request.method == 'POST':
        if claims.get("role") not in [UserRole.admin.value, UserRole.trainer.value]:
            return jsonify({"error": "Доступ заборонено"}), 403
            
        from app.models.users import Trainer
        trainer = Trainer.query.filter_by(user_id=current_user_id).first()
        if not trainer and claims.get("role") != UserRole.admin.value:
            return jsonify({"error": "Профіль тренера не знайдено"}), 404
            
        data = request.get_json() or {}
        
        # Створюємо саму програму
        from app.models.users import ClientGoal
        new_prog = TrainingProgram(
            name=data.get('name'),
            created_by=trainer.id if trainer else 1, # Default для чистих адмінів без профілю
            goal=ClientGoal[data.get('goal', 'weight_loss')],
            difficulty_level=DifficultyLevel[data.get('difficulty_level', 'beginner')],
            duration_weeks=data.get('duration_weeks', 4),
            description=data.get('description')
        )
        db.session.add(new_prog)
        db.session.flush()

        # Критерій приймання: Підтримка масового (batch) додавання вправ одразу при створенні
        exercises = data.get('exercises', [])
        for ex in exercises:
            pe = ProgramExercise(
                program_id=new_prog.id, exercise_id=ex['exercise_id'],
                day_number=ex['day_number'], order_index=ex['order_index'],
                sets=ex['sets'], reps=ex['reps'], rest_seconds=ex.get('rest_seconds', 60)
            )
            db.session.add(pe)
            
        db.session.commit()
        return jsonify({"message": "Програму тренувань створено", "id": new_prog.id}), 201

# ========================================================
# BE-9: ДЕТАЛІ ПРОГРАМИ (ГРУПУВАННЯ ПО ДНЯХ)
# ========================================================
@programs_bp.route('/training-programs/<int:program_id>', methods=['GET', 'PUT', 'DELETE'])
@jwt_required()
def modify_program(program_id):
    prog = TrainingProgram.query.get_or_404(program_id)
    
    if request.method == 'GET':
        # Критерій приймання: Повертає програму згруповану по днях: {days: [{day_number, exercises: [...]}]}
        pe_list = ProgramExercise.query.filter_by(program_id=prog.id).order_by(ProgramExercise.day_number, ProgramExercise.order_index).all()
        
        days_dict = {}
        for pe in pe_list:
            if pe.day_number not in days_dict:
                days_dict[pe.day_number] = []
            days_dict[pe.day_number].append({
                "exercise_id": pe.exercise_id,
                "name": pe.exercise.name,
                "order_index": pe.order_index,
                "sets": pe.sets,
                "reps": pe.reps
            })
            
        days_output = [{"day_number": day, "exercises": ex_list} for day, ex_list in days_dict.items()]
        return jsonify({"id": prog.id, "name": prog.name, "days": days_output}), 200

    # Тут можна додати класичні PUT/DELETE логіки...
    return jsonify({"message": "Дія виконана"}), 200

# ========================================================
# BE-10: ПРИЗНАЧЕННЯ ПРОГРАМИ КЛІЄНТУ (GET/POST/PUT)
# ========================================================
@programs_bp.route('/client-programs', methods=['GET', 'POST'])
@jwt_required()
def handle_client_programs():
    if request.method == 'POST':
        data = request.get_json() or {}
        # Створюємо призначення
        cp = ClientProgram(
            client_id=data.get('client_id'),
            program_id=data.get('program_id'),
            trainer_id=data.get('trainer_id'),
            start_date=data.get('start_date'),
            end_date=data.get('end_date'),
            status=ProgramStatus.active
        )
        db.session.add(cp)
        db.session.commit()
        return jsonify({"message": "Програму успішно призначено клієнту", "id": cp.id}), 201

# ========================================================
# BE-10: WORKOUT LOGS (ВІДМІТКА ТА ПРОГРЕС)
# ========================================================
@programs_bp.route('/workout-logs', methods=['GET', 'POST'])
@jwt_required()
def handle_workout_logs():
    current_user_id = int(get_jwt_identity())
    client = Client.query.filter_by(user_id=current_user_id).first()

    if request.method == 'POST':
        data = request.get_json() or {}
        cp_id = data.get('client_program_id')
        
        # Критерій приймання: Клієнт може створювати logs лише для своїх активних client_programs
        cp = ClientProgram.query.get_or_404(cp_id)
        if cp.client_id != client.id or cp.status != ProgramStatus.active:
            return jsonify({"error": "Заборонено: Ви можете відмічати вправи лише у своїх активних програмах"}), 403
            
        log = WorkoutLog(
            client_program_id=cp_id, exercise_id=data.get('exercise_id'),
            log_date=data.get('log_date'), sets_done=data.get('sets_done'),
            reps_done=data.get('reps_done'), weight_used_kg=data.get('weight_used_kg')
        )
        db.session.add(log)
        db.session.commit()
        return jsonify({"message": "Вправу відмічено!"}), 201

    if request.method == 'GET':
        cp_id = request.args.get('client_program_id')
        cp = ClientProgram.query.get_or_404(cp_id)
        
        # Критерій: повертає прогрес та відсоток виконання програми (виконані вправи / загальна кількість вправ у шаблоні)
        total_exercises = ProgramExercise.query.filter_by(program_id=cp.program_id).count()
        done_exercises = WorkoutLog.query.filter_by(client_program_id=cp.id).distinct(WorkoutLog.exercise_id).count()
        
        progress_percent = (done_exercises / total_exercises * 100) if total_exercises > 0 else 0
        
        logs = WorkoutLog.query.filter_by(client_program_id=cp.id).all()
        logs_output = [{"exercise_id": l.exercise_id, "date": l.log_date.isoformat(), "sets": l.sets_done} for l in logs]
        
        return jsonify({
            "progress_percent": round(progress_percent, 2),
            "total_exercises_in_template": total_exercises,
            "unique_exercises_done": done_exercises,
            "logs": logs_output
        }), 200