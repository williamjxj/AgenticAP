"""Store one pgvector embedding per invoice source document.

Revision ID: f5b2c6d8e901
Revises: abd6949925c7
"""

from collections.abc import Sequence

from alembic import op

revision: str = "f5b2c6d8e901"
down_revision: str | None = "abd6949925c7"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")
    op.execute(
        """
        CREATE TABLE invoice_embeddings (
            invoice_id UUID PRIMARY KEY REFERENCES invoices(id) ON DELETE CASCADE,
            embedding vector NOT NULL,
            content_hash VARCHAR(64) NOT NULL,
            model_name VARCHAR(255) NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
        """
    )
    op.create_index("idx_invoice_embeddings_model", "invoice_embeddings", ["model_name"])


def downgrade() -> None:
    op.drop_index("idx_invoice_embeddings_model", table_name="invoice_embeddings")
    op.drop_table("invoice_embeddings")
