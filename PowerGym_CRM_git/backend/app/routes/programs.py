from datetime import datetime
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from sqlalchemy import func
from app.models.users import db, UserRole, Client, Trainer, ClientGoal
from app.models.programs import (
    Exercise,
    TrainingProgram,
    ProgramExercise,
    ClientProgram,
    WorkoutLog,
    DifficultyLevel,
    ProgramStatus,
)

programs_bp = Blueprint('programs', __name__, url_prefix='/api')


def _parse_date(val):
    if not val:
        return datetime.utcnow().date()
    if hasattr(val, 'year'):
        return val
    return datetime.strptime(val, "%Y-%m-%d").date()


def _serialize_program_days(program_id):
    pe_list = (
        ProgramExercise.query.filter_by(program_id=program_id)
        .order_by(ProgramExercise.day_number, ProgramExercise.order_index)
        .all()
    )
    days_dict = {}
    for pe in pe_list:
        ex = db.session.get(Exercise, pe.exercise_id)
        days_dict.setdefault(pe.day_number, []).append({
            "id": pe.id,
            "exercise_id": pe.exercise_id,
            "name": ex.name if ex else f"Вправа #{pe.exercise_id}",
            "muscle_group": ex.muscle_group if ex else None,
            "order_index": pe.order_index,
            "sets": pe.sets,
            "reps": pe.reps,
            "rest_seconds": pe.rest_seconds,
            "notes": pe.notes,
        })
    return [{"day_number": day, "exercises": ex_list} for day, ex_list in days_dict.items()]


# ========================================================
# BE-9: КЕРУВАННЯ ПРОГРАМАМИ ТРЕНУВАНЬ (GET/POST)
# ========================================================
@programs_bp.route('/training-programs', methods=['GET', 'POST'])
@jwt_required()
def handle_programs():
    claims = get_jwt()
    role = claims.get("role")
    current_user_id = int(get_jwt_identity())

    if request.method == 'GET':
        if role in [UserRole.admin.value, UserRole.manager.value]:
            programs = TrainingProgram.query.order_by(TrainingProgram.id.desc()).all()
        elif role == UserRole.trainer.value:
            trainer = Trainer.query.filter_by(user_id=current_user_id).first()
            if trainer:
                programs = TrainingProgram.query.filter(
                    (TrainingProgram.created_by == trainer.id) | (TrainingProgram.is_template.is_(True))
                ).order_by(TrainingProgram.id.desc()).all()
            else:
                programs = []
        else:
            programs = TrainingProgram.query.filter_by(is_template=True).all()

        return jsonify([
            {
                "id": p.id,
                "name": p.name,
                "created_by": p.created_by,
                "goal": p.goal.value,
                "difficulty_level": p.difficulty_level.value,
                "duration_weeks": p.duration_weeks,
                "is_template": p.is_template,
                "description": p.description,
                "days": _serialize_program_days(p.id),
            }
            for p in programs
        ]), 200

    if role not in [UserRole.admin.value, UserRole.trainer.value]:
        return jsonify({"error": "Доступ заборонено"}), 403

    trainer = Trainer.query.filter_by(user_id=current_user_id).first()
    if not trainer:
        if role != UserRole.admin.value:
            return jsonify({"error": "Профіль тренера не знайдено"}), 404
        trainer = Trainer.query.first()
        if not trainer:
            return jsonify({"error": "У системі ще немає жодного тренера"}), 400

    data = request.get_json() or {}
    name = (data.get('name') or '').strip()
    if not name:
        return jsonify({"error": "Назва програми обов'язкова"}), 400

    goal_str = data.get('goal', 'general_fitness')
    diff_str = data.get('difficulty_level', 'beginner')
    if goal_str not in [g.value for g in ClientGoal]:
        return jsonify({"error": "Невірна ціль програми"}), 400
    if diff_str not in [d.value for d in DifficultyLevel]:
        return jsonify({"error": "Невірний рівень складності"}), 400

    new_prog = TrainingProgram(
        name=name,
        created_by=trainer.id,
        goal=ClientGoal[goal_str],
        difficulty_level=DifficultyLevel[diff_str],
        duration_weeks=int(data.get('duration_weeks') or 4),
        is_template=bool(data.get('is_template', True)),
        description=data.get('description'),
    )
    db.session.add(new_prog)
    db.session.flush()

    for idx, ex in enumerate(data.get('exercises', []), start=1):
        pe = ProgramExercise(
            program_id=new_prog.id,
            exercise_id=ex['exercise_id'],
            day_number=int(ex.get('day_number', 1)),
            order_index=int(ex.get('order_index', idx)),
            sets=int(ex.get('sets', 3)),
            reps=int(ex.get('reps', 10)),
            rest_seconds=int(ex.get('rest_seconds', 60)),
            notes=ex.get('notes'),
        )
        db.session.add(pe)

    db.session.commit()
    return jsonify({"message": "Програму тренувань створено", "id": new_prog.id}), 201


# ========================================================
# BE-9: ДЕТАЛІ, ОНОВЛЕННЯ ТА ВИДАЛЕННЯ ПРОГРАМИ
# ========================================================
@programs_bp.route('/training-programs/<int:program_id>', methods=['GET', 'PUT', 'DELETE'])
@jwt_required()
def modify_program(program_id):
    prog = db.session.get(TrainingProgram, program_id)
    if not prog:
        return jsonify({"error": "Програму не знайдено"}), 404

    if request.method == 'GET':
        return jsonify({
            "id": prog.id,
            "name": prog.name,
            "goal": prog.goal.value,
            "difficulty_level": prog.difficulty_level.value,
            "duration_weeks": prog.duration_weeks,
            "description": prog.description,
            "days": _serialize_program_days(prog.id),
        }), 200

    claims = get_jwt()
    if claims.get("role") not in [UserRole.admin.value, UserRole.trainer.value]:
        return jsonify({"error": "Доступ заборонено"}), 403

    if request.method == 'PUT':
        data = request.get_json() or {}
        if 'name' in data:
            prog.name = data['name']
        if 'goal' in data and data['goal'] in [g.value for g in ClientGoal]:
            prog.goal = ClientGoal[data['goal']]
        if 'difficulty_level' in data and data['difficulty_level'] in [d.value for d in DifficultyLevel]:
            prog.difficulty_level = DifficultyLevel[data['difficulty_level']]
        if 'duration_weeks' in data:
            prog.duration_weeks = int(data['duration_weeks'])
        if 'description' in data:
            prog.description = data['description']
        db.session.commit()
        return jsonify({"message": "Програму оновлено"}), 200

    if ClientProgram.query.filter_by(program_id=prog.id).first():
        return jsonify({"error": "Неможливо видалити програму, яка вже призначена клієнтам"}), 409

    ProgramExercise.query.filter_by(program_id=prog.id).delete()
    db.session.delete(prog)
    db.session.commit()
    return jsonify({"message": "Програму видалено"}), 200


# ========================================================
# BE-10: ПРИЗНАЧЕННЯ ПРОГРАМИ КЛІЄНТУ (GET/POST)
# ========================================================
@programs_bp.route('/client-programs', methods=['GET', 'POST'])
@jwt_required()
def handle_client_programs():
    claims = get_jwt()
    role = claims.get("role")
    current_user_id = int(get_jwt_identity())

    if request.method == 'GET':
        query = ClientProgram.query
        if role == UserRole.client.value:
            client = Client.query.filter_by(user_id=current_user_id).first()
            if not client:
                return jsonify([]), 200
            query = query.filter(ClientProgram.client_id == client.id)
        elif role == UserRole.trainer.value:
            trainer = Trainer.query.filter_by(user_id=current_user_id).first()
            if trainer:
                query = query.filter(ClientProgram.trainer_id == trainer.id)
            else:
                return jsonify([]), 200

        assignments = query.order_by(ClientProgram.id.desc()).all()
        output = []
        for cp in assignments:
            prog = db.session.get(TrainingProgram, cp.program_id)
            cl = db.session.get(Client, cp.client_id)
            tr = db.session.get(Trainer, cp.trainer_id)
            total_ex = ProgramExercise.query.filter_by(program_id=cp.program_id).count()
            done_ex = (
                db.session.query(func.count(func.distinct(WorkoutLog.exercise_id)))
                .filter(WorkoutLog.client_program_id == cp.id)
                .scalar()
                or 0
            )
            progress = round((done_ex / total_ex * 100), 2) if total_ex > 0 else 0.0
            output.append({
                "id": cp.id,
                "client_id": cp.client_id,
                "client_name": (
                    f"{cl.user.first_name or ''} {cl.user.last_name or ''}".strip() or cl.user.email
                    if cl and cl.user
                    else "-"
                ),
                "program_id": cp.program_id,
                "program_name": prog.name if prog else "-",
                "goal": prog.goal.value if prog else None,
                "difficulty_level": prog.difficulty_level.value if prog else None,
                "trainer_id": cp.trainer_id,
                "trainer_name": (
                    f"{tr.user.first_name or ''} {tr.user.last_name or ''}".strip() or tr.user.email
                    if tr and tr.user
                    else "-"
                ),
                "start_date": cp.start_date.isoformat(),
                "end_date": cp.end_date.isoformat(),
                "status": cp.status.value,
                "progress_percent": progress,
                "days": _serialize_program_days(cp.program_id),
            })
        return jsonify(output), 200

    if role not in [UserRole.admin.value, UserRole.trainer.value]:
        return jsonify({"error": "Доступ заборонено"}), 403

    data = request.get_json() or {}
    client_id = data.get('client_id')
    program_id = data.get('program_id')
    trainer_id = data.get('trainer_id')

    if not trainer_id and role == UserRole.trainer.value:
        tr = Trainer.query.filter_by(user_id=current_user_id).first()
        trainer_id = tr.id if tr else None
    if not trainer_id:
        prog = db.session.get(TrainingProgram, program_id) if program_id else None
        trainer_id = prog.created_by if prog else None

    if not client_id or not program_id or not trainer_id:
        return jsonify({"error": "client_id, program_id та trainer_id обов'язкові"}), 400

    cp = ClientProgram(
        client_id=client_id,
        program_id=program_id,
        trainer_id=trainer_id,
        start_date=_parse_date(data.get('start_date')),
        end_date=_parse_date(data.get('end_date')),
        status=ProgramStatus.active,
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
        if not client:
            return jsonify({"error": "Тільки клієнти можуть логувати тренування"}), 403

        data = request.get_json() or {}
        cp_id = data.get('client_program_id')
        cp = db.session.get(ClientProgram, cp_id) if cp_id else None
        if not cp:
            return jsonify({"error": "Призначену програму не знайдено"}), 404

        if cp.client_id != client.id or cp.status != ProgramStatus.active:
            return jsonify({"error": "Заборонено: Ви можете відмічати вправи лише у своїх активних програмах"}), 403

        log = WorkoutLog(
            client_program_id=cp_id,
            exercise_id=data.get('exercise_id'),
            log_date=_parse_date(data.get('log_date')),
            sets_done=int(data.get('sets_done') or 1),
            reps_done=int(data.get('reps_done') or 1),
            weight_used_kg=data.get('weight_used_kg') or None,
            notes=data.get('notes'),
        )
        db.session.add(log)
        db.session.commit()
        return jsonify({"message": "Вправу відмічено!"}), 201

    cp_id = request.args.get('client_program_id', type=int)
    cp = db.session.get(ClientProgram, cp_id) if cp_id else None
    if not cp:
        return jsonify({"error": "Призначену програму не знайдено"}), 404

    total_exercises = ProgramExercise.query.filter_by(program_id=cp.program_id).count()
    done_exercises = (
        db.session.query(func.count(func.distinct(WorkoutLog.exercise_id)))
        .filter(WorkoutLog.client_program_id == cp.id)
        .scalar()
        or 0
    )

    progress_percent = (done_exercises / total_exercises * 100) if total_exercises > 0 else 0

    logs = WorkoutLog.query.filter_by(client_program_id=cp.id).order_by(WorkoutLog.log_date.desc()).all()
    logs_output = []
    for l in logs:
        ex = db.session.get(Exercise, l.exercise_id)
        logs_output.append({
            "id": l.id,
            "exercise_id": l.exercise_id,
            "exercise_name": ex.name if ex else f"Вправа #{l.exercise_id}",
            "date": l.log_date.isoformat(),
            "sets": l.sets_done,
            "reps": l.reps_done,
            "weight_used_kg": float(l.weight_used_kg) if l.weight_used_kg is not None else None,
        })

    return jsonify({
        "progress_percent": round(progress_percent, 2),
        "total_exercises_in_template": total_exercises,
        "unique_exercises_done": done_exercises,
        "logs": logs_output,
    }), 200
