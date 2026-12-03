"""add missing installation and rule_evaluation indexes

Revision ID: 008_add_missing_indexes
Revises: 007_phase_5d_analytics_audit
Create Date: 2026-12-03 21:00:00.000000

"""
from typing import Sequence, Union
from alembic import op


revision: str = "008_add_missing_indexes"
down_revision: Union[str, None] = "007_phase_5d_analytics_audit"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("installations") as batch_op:
        batch_op.create_index("ix_installations_account_id", ["account_id"], unique=False)
    with op.batch_alter_table("rule_evaluations") as batch_op:
        batch_op.create_index("ix_rule_evaluations_rule_id", ["rule_id"], unique=False)


def downgrade() -> None:
    with op.batch_alter_table("rule_evaluations") as batch_op:
        batch_op.drop_index("ix_rule_evaluations_rule_id")
    with op.batch_alter_table("installations") as batch_op:
        batch_op.drop_index("ix_installations_account_id")
