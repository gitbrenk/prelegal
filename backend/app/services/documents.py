"""The documents Prelegal can draft, and the rules for their fields.

Every document has its own key terms (from templates/documents.json) plus the
same eight party fields. Field values are plain text, keyed by field key.
"""

from pathlib import Path

from app.schemas.documents import DocumentsFile, DocumentSpec, FieldSpec

# (key suffix, label, description) of each party field.
PARTY_ATTRIBUTES = (
    ("Company", "Company", "company name"),
    ("Name", "Signatory Name", "signatory's name"),
    ("Title", "Signatory Title", "signatory's title"),
    ("NoticeAddress", "Notice Address", "email or postal address for legal notices"),
)


class Catalog:
    def __init__(self, documents: tuple[DocumentSpec, ...]) -> None:
        self.documents = {document.id: document for document in documents}

    @classmethod
    def load(cls, path: Path) -> "Catalog":
        return cls(DocumentsFile.model_validate_json(path.read_bytes()).documents)

    def get(self, document_id: str | None) -> DocumentSpec | None:
        return self.documents.get(document_id) if document_id else None


def party_fields(document: DocumentSpec) -> list[FieldSpec]:
    return [
        FieldSpec(
            key=f"party{number}{suffix}",
            label=f"{role} {label}",
            description=f"The {role}'s {description}.",
        )
        for number, role in enumerate(document.parties, start=1)
        for suffix, label, description in PARTY_ATTRIBUTES
    ]


def all_fields(document: DocumentSpec) -> list[FieldSpec]:
    return [*document.fields, *party_fields(document)]


def fields_for_document(document: DocumentSpec, current: dict[str, str]) -> dict[str, str]:
    """The fields for `document`: values it shares with `current` carry over,
    the rest start from the document's defaults (or blank)."""
    return {
        field.key: current.get(field.key, field.default or "") for field in all_fields(document)
    }
