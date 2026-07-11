import enum
from datetime import datetime
from app.models.users import db

class DifficultyLevel(enum.Enum):
    beginner = 'beginner'
    intermediate = 'intermediate'
    advanced = 'advanced'

class ProgramStatus(enum.Enum):
    active = 'active'
    completed = 'completed'
    paused = 'paused'

class Exercise(db.Model):
    __tablename__ = 'exercises'
    __table_args__ = {'mysql_engine': 'InnoDB', 'mysql_charset': 'utf8mb4'}

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    name = db.Column(db.String(120), nullable=False)
    muscle_group = db.Column(db.String(60), nullable=True)
    equipment_id = db.Column(db.Integer, db.ForeignKey('equipment.id', ondelete='RESTRICT'), nullable=True)
    difficulty = db.Column(db.Enum(DifficultyLevel), nullable=False)
    video_url = db.Column(db.String(255), nullable=True)
    description = db.Column(db.Text, nullable=True)

class TrainingProgram(db.Model):
    __tablename__ = 'training_programs'
    __table_args__ = {'mysql_engine': 'InnoDB', 'mysql_charset': 'utf8mb4'}

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    name = db.Column(db.String(150), nullable=False)
    created_by = db.Column(db.Integer, db.ForeignKey('trainers.id', ondelete='RESTRICT'), nullable=False)
    
    from app.models.users import ClientGoal
    goal = db.Column(db.Enum(ClientGoal), nullable=False)
    difficulty_level = db.Column(db.Enum(DifficultyLevel), nullable=False)
    duration_weeks = db.Column(db.SmallInteger, nullable=False)
    is_template = db.Column(db.Boolean, default=True, nullable=False)
    description = db.Column(db.Text, nullable=True)

class ProgramExercise(db.Model):
    __tablename__ = 'program_exercises'
    __table_args__ = {'mysql_engine': 'InnoDB', 'mysql_charset': 'utf8mb4'}

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    program_id = db.Column(db.Integer, db.ForeignKey('training_programs.id', ondelete='RESTRICT'), nullable=False)
    exercise_id = db.Column(db.Integer, db.ForeignKey('exercises.id', ondelete='RESTRICT'), nullable=False)
    
    day_number = db.Column(db.SmallInteger, nullable=False)
    order_index = db.Column(db.SmallInteger, nullable=False)
    sets = db.Column(db.SmallInteger, nullable=False)
    reps = db.Column(db.SmallInteger, nullable=False)
    rest_seconds = db.Column(db.SmallInteger, nullable=False)
    notes = db.Column(db.String(255), nullable=True)

class ClientProgram(db.Model):
    __tablename__ = 'client_programs'
    __table_args__ = {'mysql_engine': 'InnoDB', 'mysql_charset': 'utf8mb4'}

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    client_id = db.Column(db.Integer, db.ForeignKey('clients.id', ondelete='RESTRICT'), nullable=False)
    program_id = db.Column(db.Integer, db.ForeignKey('training_programs.id', ondelete='RESTRICT'), nullable=False)
    trainer_id = db.Column(db.Integer, db.ForeignKey('trainers.id', ondelete='RESTRICT'), nullable=False)
    
    start_date = db.Column(db.Date, nullable=False)
    end_date = db.Column(db.Date, nullable=False)
    status = db.Column(db.Enum(ProgramStatus), default=ProgramStatus.active, nullable=False)

class WorkoutLog(db.Model):
    __tablename__ = 'workout_logs'
    __table_args__ = {'mysql_engine': 'InnoDB', 'mysql_charset': 'utf8mb4'}

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    client_program_id = db.Column(db.Integer, db.ForeignKey('client_programs.id', ondelete='CASCADE'), nullable=False)
    exercise_id = db.Column(db.Integer, db.ForeignKey('exercises.id', ondelete='RESTRICT'), nullable=False)
    
    log_date = db.Column(db.Date, nullable=False)
    sets_done = db.Column(db.SmallInteger, nullable=False)
    reps_done = db.Column(db.SmallInteger, nullable=False)
    weight_used_kg = db.Column(db.Numeric(5, 2), nullable=True)
    notes = db.Column(db.String(255), nullable=True)