"""phase 2 location data foundation

Revision ID: 0a3bca9b51f2
Revises: 59fe7d2fdb5d
Create Date: 2026-09-16

Phase 2 adds field-capture foundations to the locations table:
- accuracy_meters / altitude (nullable; NULL means unknown, never fake)
- source (where coordinates came from)
- captured_at / verification_status / verified_at / verified_by
- floor_id FK (explicit Campus -> Building -> Floor -> Room linkage)
- new LocationCategory values (GATE, ENTRANCE, WASHROOM, ATM, SECURITY,
  AUDITORIUM, OFFICE, PATH, LANDMARK, CANTEEN)
- unique constraints: floors(building_id, floor_number),
  rooms(building_id, room_number)
- two users indexes missed by the Phase 1 stamp (campusnav.db was stamped,
  not migrated, so they were never created there)

SQLite vs PostgreSQL notes:
- SQLite stores enums as VARCHAR and cannot ALTER an enum type; the new
  category labels need no DDL on SQLite. On PostgreSQL each new label is
  added with ALTER TYPE ... ADD VALUE IF NOT EXISTS.
- SQLite cannot ADD a CHECK constraint via ALTER TABLE, so the model-level
  range checks (latitude/longitude/accuracy) are enforced for PostgreSQL
  here and enforced for all backends at the API/Pydantic layer.
- Non-nullable new columns carry a server_default so existing rows
  (all demo/seed data) become source=MANUAL, verification_status=UNVERIFIED.
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


revision: str = '0a3bca9b51f2'
down_revision: Union[str, None] = '59fe7d2fdb5d'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# New LocationCategory labels introduced in Phase 2 (already present in the
# Python enum; PostgreSQL needs them added to the existing enum type).
_NEW_CATEGORY_LABELS = [
    "CANTEEN", "OFFICE", "AUDITORIUM", "GATE", "ENTRANCE",
    "WASHROOM", "ATM", "SECURITY", "PATH", "LANDMARK",
]


def _is_postgresql() -> bool:
    return op.get_bind().dialect.name == "postgresql"


def upgrade() -> None:
    # Batch mode: SQLite cannot ADD constraints (unique/FK) or columns with
    # server-side semantics via plain ALTER TABLE; batch recreates the table
    # with a copy-and-move strategy. On PostgreSQL batch emits plain ALTERs.
    with op.batch_alter_table('floors') as batch_op:
        batch_op.create_unique_constraint('uq_floors_building_floor_number', ['building_id', 'floor_number'])
    with op.batch_alter_table('rooms') as batch_op:
        batch_op.create_unique_constraint('uq_rooms_building_room_number', ['building_id', 'room_number'])
    with op.batch_alter_table('locations') as batch_op:
        batch_op.add_column(sa.Column('floor_id', sa.Integer(), nullable=True))
        batch_op.add_column(sa.Column('accuracy_meters', sa.Float(), nullable=True))
        batch_op.add_column(sa.Column('altitude', sa.Float(), nullable=True))
        batch_op.add_column(sa.Column(
            'source',
            sa.Enum('MANUAL', 'GPS', 'IMPORTED', 'GOOGLE_MAPS_REFERENCE', 'OTHER', name='locationsource'),
            nullable=False, server_default='MANUAL',
        ))
        batch_op.add_column(sa.Column('captured_at', sa.DateTime(timezone=True), nullable=True))
        batch_op.add_column(sa.Column(
            'verification_status',
            sa.Enum('UNVERIFIED', 'FIELD_CAPTURED', 'REVIEWED', 'VERIFIED', name='verificationstatus'),
            nullable=False, server_default='UNVERIFIED',
        ))
        batch_op.add_column(sa.Column('verified_at', sa.DateTime(timezone=True), nullable=True))
        batch_op.add_column(sa.Column('verified_by', sa.Integer(), nullable=True))
        batch_op.create_foreign_key('fk_locations_verified_by_users', 'users', ['verified_by'], ['id'])
        batch_op.create_foreign_key('fk_locations_floor_id_floors', 'floors', ['floor_id'], ['id'])
    op.create_index(op.f('ix_locations_source'), 'locations', ['source'], unique=False)
    op.create_index(op.f('ix_locations_verification_status'), 'locations', ['verification_status'], unique=False)
    op.create_index(op.f('ix_users_clerk_user_id'), 'users', ['clerk_user_id'], unique=True)
    op.create_index(op.f('ix_users_student_id'), 'users', ['student_id'], unique=False)

    if _is_postgresql():
        # New category labels for the pre-existing locationcategory enum type.
        for label in _NEW_CATEGORY_LABELS:
            op.execute(sa.text(f"ALTER TYPE locationcategory ADD VALUE IF NOT EXISTS '{label}'"))
        # Range checks mirror the SQLAlchemy CheckConstraints (SQLite cannot
        # ADD CHECK via ALTER TABLE; API/Pydantic validation covers SQLite).
        op.execute(sa.text(
            "ALTER TABLE locations ADD CONSTRAINT ck_locations_latitude_range "
            "CHECK (latitude >= -90 AND latitude <= 90)"
        ))
        op.execute(sa.text(
            "ALTER TABLE locations ADD CONSTRAINT ck_locations_longitude_range "
            "CHECK (longitude >= -180 AND longitude <= 180)"
        ))
        op.execute(sa.text(
            "ALTER TABLE locations ADD CONSTRAINT ck_locations_accuracy_non_negative "
            "CHECK (accuracy_meters IS NULL OR accuracy_meters >= 0)"
        ))


def downgrade() -> None:
    if _is_postgresql():
        op.execute(sa.text("ALTER TABLE locations DROP CONSTRAINT IF EXISTS ck_locations_accuracy_non_negative"))
        op.execute(sa.text("ALTER TABLE locations DROP CONSTRAINT IF EXISTS ck_locations_longitude_range"))
        op.execute(sa.text("ALTER TABLE locations DROP CONSTRAINT IF EXISTS ck_locations_latitude_range"))
        # NOTE: PostgreSQL cannot remove enum labels; the Phase 2 category
        # labels remain valid values after downgrade. This is harmless.
    op.drop_index(op.f('ix_users_student_id'), table_name='users')
    op.drop_index(op.f('ix_users_clerk_user_id'), table_name='users')
    with op.batch_alter_table('rooms') as batch_op:
        batch_op.drop_constraint('uq_rooms_building_room_number', type_='unique')
    # Batch mode so the FK/column drops work on SQLite as well as PostgreSQL.
    with op.batch_alter_table('locations') as batch_op:
        batch_op.drop_constraint('fk_locations_floor_id_floors', type_='foreignkey')
        batch_op.drop_constraint('fk_locations_verified_by_users', type_='foreignkey')
        batch_op.drop_index('ix_locations_verification_status')
        batch_op.drop_index('ix_locations_source')
        batch_op.drop_column('verified_by')
        batch_op.drop_column('verified_at')
        batch_op.drop_column('verification_status')
        batch_op.drop_column('captured_at')
        batch_op.drop_column('source')
        batch_op.drop_column('altitude')
        batch_op.drop_column('accuracy_meters')
        batch_op.drop_column('floor_id')
    with op.batch_alter_table('floors') as batch_op:
        batch_op.drop_constraint('uq_floors_building_floor_number', type_='unique')
