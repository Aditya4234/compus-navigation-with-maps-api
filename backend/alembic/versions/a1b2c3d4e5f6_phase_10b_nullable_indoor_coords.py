"""phase_10b_nullable_indoor_coordinates_and_distances

Revision ID: a1b2c3d4e5f6
Revises: 4b77143b79ac
Create Date: 2026-09-17 10:00:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


revision: str = 'a1b2c3d4e5f6'
down_revision: Union[str, None] = '4b77143b79ac'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

def upgrade() -> None:
    # Make NavigationNode.x and NavigationNode.y nullable
    # Previously NOT NULL with default=0 — misleading for unsurveyed indoor positions.
    # Now NULL explicitly means "position not yet surveyed/floor-plan data unavailable".
    op.alter_column('navigation_nodes', 'x', existing_type=sa.Float(), nullable=True)
    op.alter_column('navigation_nodes', 'y', existing_type=sa.Float(), nullable=True)

    # Make NavigationEdge.distance nullable
    # Previously NOT NULL — required a fabricated value for logical indoor edges.
    # Now NULL explicitly means "logical connectivity recorded, physical distance not yet measured".
    op.alter_column('navigation_edges', 'distance', existing_type=sa.Float(), nullable=True)

def downgrade() -> None:
    op.alter_column('navigation_edges', 'distance', existing_type=sa.Float(), nullable=False)
    op.alter_column('navigation_nodes', 'y', existing_type=sa.Float(), nullable=False)
    op.alter_column('navigation_nodes', 'x', existing_type=sa.Float(), nullable=False)
