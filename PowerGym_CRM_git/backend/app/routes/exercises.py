from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt
from app.models.users import db, UserRole
from app.models.equipment import Equipment
from app.models.programs import Exercise, ProgramExercise, DifficultyLevel
from app.routes.users import roles_required

exercises_bp = Blueprint('exercises', __name__, url_prefix='/api/exercises')


@exercises_bp.route('', methods=['GET', 'POST'])
@jwt_required()
def handle_exercises():
    if request.method == 'GET':
        muscle_group = request.args.get('muscle_group')
        difficulty = request.args.get('difficulty')

        query = Exercise.query
        if muscle_group:
            query = query.filter(Exercise.muscle_group == muscle_group)
        if difficulty and difficulty in [d.value for d in DifficultyLevel]:
            query = query.filter(Exercise.difficulty == DifficultyLevel[difficulty])

        exercises = query.order_by(Exercise.id).all()
        output = []

        for e in exercises:
            equipment_info = None
            equipment_unavailable = False

            if e.equipment_id:
                item = db.session.get(Equipment, e.equipment_id)
                if item:
                    item_status = item.status.value
                    equipment_info = {
                        "id": item.id,
                        "name": item.name,
                        "status": item_status,
                    }
                    if item_status != 'working':
                        equipment_unavailable = True

            output.append({
                "id": e.id,
                "name": e.name,
                "muscle_group": e.muscle_group,
                "difficulty": e.difficulty.value,
                "video_url": e.video_url,
                "description": e.description,
                "equipment_id": e.equipment_id,
                "equipment": equipment_info,
                "equipment_unavailable": equipment_unavailable,
            })
        return jsonify(output), 200

    claims = get_jwt()
    if claims.get("role") not in [UserRole.admin.value, UserRole.trainer.value]:
        return jsonify({"error": "Доступ заборонено (лише для адмінів та тренерів)"}), 403

    data = request.get_json() or {}
    name = (data.get('name') or '').strip()
    difficulty_str = data.get('difficulty', 'beginner')

    if not name:
        return jsonify({"error": "Назва вправи (name) обов'язкова"}), 400
    if difficulty_str not in [d.value for d in DifficultyLevel]:
        return jsonify({"error": "Невалідний рівень складності"}), 400

    new_exercise = Exercise(
        name=name,
        muscle_group=data.get('muscle_group'),
        equipment_id=data.get('equipment_id') or None,
        difficulty=DifficultyLevel[difficulty_str],
        video_url=data.get('video_url'),
        description=data.get('description'),
    )
    db.session.add(new_exercise)
    db.session.commit()
    return jsonify({"message": "Вправу створено успішно", "id": new_exercise.id}), 201


@exercises_bp.route('/<int:exercise_id>', methods=['PUT', 'DELETE'])
@jwt_required()
@roles_required('admin', 'trainer')
def modify_exercise(exercise_id):
    ex = db.session.get(Exercise, exercise_id)
    if not ex:
        return jsonify({"error": "Вправу не знайдено"}), 404

    if request.method == 'PUT':
        data = request.get_json() or {}
        if 'name' in data:
            ex.name = data['name']
        if 'muscle_group' in data:
            ex.muscle_group = data['muscle_group']
        if 'difficulty' in data:
            if data['difficulty'] not in [d.value for d in DifficultyLevel]:
                return jsonify({"error": "Невалідний рівень складності"}), 400
            ex.difficulty = DifficultyLevel[data['difficulty']]
        if 'equipment_id' in data:
            ex.equipment_id = data['equipment_id'] or None
        if 'video_url' in data:
            ex.video_url = data['video_url']
        if 'description' in data:
            ex.description = data['description']
        db.session.commit()
        return jsonify({"message": "Вправу оновлено"}), 200

    if ProgramExercise.query.filter_by(exercise_id=ex.id).first():
        return jsonify({"error": "Заборонено видалення: ця вправа використовується в тренувальних програмах"}), 409

    db.session.delete(ex)
    db.session.commit()
    return jsonify({"message": "Вправу успішно видалено з бібліотеки"}), 200
