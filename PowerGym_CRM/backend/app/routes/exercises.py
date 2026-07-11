from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.models.users import db, UserRole
from app.models.programs import Exercise, ProgramExercise, DifficultyLevel
from app.routes.users import roles_required

exercises_bp = Blueprint('exercises', __name__, url_prefix='/api/exercises')

@exercises_bp.route('', methods=['GET', 'POST'])
@jwt_required()
def handle_exercises():
    # GET — список вправ з фільтрами та підвантаженням обладнання (BE-21)
    if request.method == 'GET':
        muscle_group = request.args.get('muscle_group')
        difficulty = request.args.get('difficulty')
        
        query = Exercise.query
        if muscle_group:
            query = query.filter(Exercise.muscle_group == muscle_group)
        if difficulty:
            query = query.filter(Exercise.difficulty == difficulty)
            
        exercises = query.all()
        output = []
        
        # Динамічно підтягуємо модель обладнання для перевірки статусу розробником
        import app.models.equipment as eq_mod
        equip_class = getattr(eq_mod, 'Equipment', None)

        for e in exercises:
            equipment_info = None
            equipment_unavailable = False
            
            if e.equipment_id and equip_class:
                item = equip_class.query.get(e.equipment_id)
                if item:
                    item_status = item.status if isinstance(item.status, str) else item.status.value
                    equipment_info = {
                        "id": item.id,
                        "name": item.name,
                        "status": item_status
                    }
                    # Критерій приймання: якщо status != 'working', прапорець true
                    if item_status != 'working':
                        equipment_unavailable = True

            output.append({
                "id": e.id,
                "name": e.name,
                "muscle_group": e.muscle_group,
                "difficulty": e.difficulty.value,
                "description": e.description,
                "equipment": equipment_info,
                "equipment_unavailable": equipment_unavailable
            })
        return jsonify(output), 200

    # POST — створення (доступне тренеру та адміну)
    if request.method == 'POST':
        from flask_jwt_extended import get_jwt
        claims = get_jwt()
        if claims.get("role") not in [UserRole.admin.value, UserRole.trainer.value]:
            return jsonify({"error": "Доступ заборонено (лише для адмінів та тренерів)"}), 403
            
        data = request.get_json() or {}
        name = data.get('name')
        difficulty_str = data.get('difficulty')
        
        # Критерій валідації за ТЗ
        if not name:
            return jsonify({"error": "Назва вправи (name) обов'язкова"}), 400
        if difficulty_str not in [d.value for d in DifficultyLevel]:
            return jsonify({"error": "Невалідний рівень складності"}), 400
            
        new_exercise = Exercise(
            name=name,
            muscle_group=data.get('muscle_group'),
            equipment_id=data.get('equipment_id'),
            difficulty=DifficultyLevel[difficulty_str],
            video_url=data.get('video_url'),
            description=data.get('description')
        )
        db.session.add(new_exercise)
        db.session.commit()
        return jsonify({"message": "Вправу створено успішно", "id": new_exercise.id}), 201

@exercises_bp.route('/<int:exercise_id>', methods=['PUT', 'DELETE'])
@jwt_required()
@roles_required('admin', 'trainer')
def modify_exercise(exercise_id):
    ex = Exercise.query.get_or_404(exercise_id)
    
    if request.method == 'PUT':
        data = request.get_json() or {}
        ex.name = data.get('name', ex.name)
        ex.muscle_group = data.get('muscle_group', ex.muscle_group)
        if 'difficulty' in data:
            ex.difficulty = DifficultyLevel[data['difficulty']]
        ex.description = data.get('description', ex.description)
        db.session.commit()
        return jsonify({"message": "Вправу оновлено"}), 200
        
    if request.method == 'DELETE':
        # Критерій приймання: Видалення вправи, яка використовується в программах, забороняється (409)
        used = ProgramExercise.query.filter_by(exercise_id=ex.id).first()
        if used:
            return jsonify({"error": "Заборонено видалення: ця вправа використовується в тренувальних програмах"}), 409
            
        db.session.delete(ex)
        db.session.commit()
        return jsonify({"message": "Вправу успішно видалено з бібліотеки"}), 200