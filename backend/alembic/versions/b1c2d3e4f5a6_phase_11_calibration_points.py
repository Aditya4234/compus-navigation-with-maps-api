"""Phase 11: Add calibration_points table for indoor floor plan calibration

Revision ID: b1c2d3e4f5a6
Revises: a1b2c3d4e5f6
Create Date: 2026-09-17
"""
from alembic import op
import sqlalchemy as sa

revision = 'b1c2d3e4f5a6'
down_revision = 'a1b2c3d4e5f6'
branch_labels = None
depends_on = None

def upgrade() -> None:
    op.create_table(
        'calibration_points',
        sa.Column('id', sa.Integer(), primary_key=True, index=True),
        sa.Column('floor_id', sa.Integer(), sa.ForeignKey('floors.id'), nullable=False, index=True),
        sa.Column('identifier', sa.String(100), nullable=False),
        sa.Column('gps_latitude', sa.Float(), nullable=False),
        sa.Column('gps_longitude', sa.Float(), nullable=False),
        sa.Column('canvas_x', sa.Float(), nullable=False),
        sa.Column('canvas_y', sa.Float(), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('source', sa.String(100), nullable=True),
        sa.Column('provenance', sa.String(50), server_default='UNKNOWN'),
        sa.Column('verification_status', sa.String(20), server_default='UNVERIFIED'),
        sa.Column('verified_by', sa.Integer(), sa.ForeignKey('users.id'), nullable=True),
        sa.Column('verified_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('is_active', sa.Boolean(), server_default=sa.text('true')),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.UniqueConstraint('floor_id', 'identifier', name='uq_calibration_points_floor_identifier'),
    )

def downgrade() -> None:
    op.drop_table('calibration_points')
