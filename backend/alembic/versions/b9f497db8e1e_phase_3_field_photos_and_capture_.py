"""phase 3 field photos and capture attribution

Revision ID: b9f497db8e1e
Revises: 0a3bca9b51f2
Create Date: 2026-09-16 14:01:40.906904

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


revision: str = 'b9f497db8e1e'
down_revision: Union[str, None] = '0a3bca9b51f2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

def upgrade() -> None:
    op.create_table('location_photos',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('location_id', sa.Integer(), nullable=False),
    sa.Column('stored_filename', sa.String(length=255), nullable=False),
    sa.Column('original_filename', sa.String(length=255), nullable=True),
    sa.Column('content_type', sa.String(length=100), nullable=False),
    sa.Column('size_bytes', sa.Integer(), nullable=False),
    sa.Column('latitude', sa.Float(), nullable=True),
    sa.Column('longitude', sa.Float(), nullable=True),
    sa.Column('accuracy_meters', sa.Float(), nullable=True),
    sa.Column('altitude', sa.Float(), nullable=True),
    sa.Column('captured_at', sa.DateTime(timezone=True), nullable=True),
    sa.Column('direction_degrees', sa.Float(), nullable=True),
    sa.Column('device_info', sa.String(length=200), nullable=True),
    sa.Column('photo_type', sa.String(length=50), nullable=True),
    sa.Column('description', sa.Text(), nullable=True),
    sa.Column('verification_status', sa.Enum('UNVERIFIED', 'FIELD_CAPTURED', 'REVIEWED', 'VERIFIED', name='verificationstatus'), nullable=False),
    sa.Column('uploaded_by', sa.Integer(), nullable=True),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=True),
    sa.ForeignKeyConstraint(['location_id'], ['locations.id'], ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['uploaded_by'], ['users.id'], ),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('stored_filename')
    )
    op.create_index(op.f('ix_location_photos_id'), 'location_photos', ['id'], unique=False)
    op.create_index(op.f('ix_location_photos_location_id'), 'location_photos', ['location_id'], unique=False)
    op.create_index(op.f('ix_location_photos_verification_status'), 'location_photos', ['verification_status'], unique=False)
    # Batch mode: SQLite cannot ADD a foreign key via plain ALTER TABLE.
    with op.batch_alter_table('locations') as batch_op:
        batch_op.add_column(sa.Column('captured_by', sa.Integer(), nullable=True))
        batch_op.create_foreign_key('fk_locations_captured_by_users', 'users', ['captured_by'], ['id'])

def downgrade() -> None:
    with op.batch_alter_table('locations') as batch_op:
        batch_op.drop_constraint('fk_locations_captured_by_users', type_='foreignkey')
        batch_op.drop_column('captured_by')
    op.drop_index(op.f('ix_location_photos_verification_status'), table_name='location_photos')
    op.drop_index(op.f('ix_location_photos_location_id'), table_name='location_photos')
    op.drop_index(op.f('ix_location_photos_id'), table_name='location_photos')
    op.drop_table('location_photos')
