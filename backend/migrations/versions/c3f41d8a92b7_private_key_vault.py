"""Add encrypted private key vault per user."""
from alembic import op
import sqlalchemy as sa

revision = 'c3f41d8a92b7'
down_revision = 'a45265501abe'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'private_key_vaults',
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id'), primary_key=True),
        sa.Column('encrypted_private_key', sa.Text(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
    )


def downgrade():
    op.drop_table('private_key_vaults')
