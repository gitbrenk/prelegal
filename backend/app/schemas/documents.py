"""The document catalog: templates/documents.json, shared with the frontend."""

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel


class SpecModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, frozen=True)


class FieldSpec(SpecModel):
    key: str
    label: str
    description: str
    default: str | None = None


class DocumentSpec(SpecModel):
    id: str
    name: str
    short_name: str
    description: str
    template: str
    standard_terms_url: str | None = None
    parties: tuple[str, str]
    fields: tuple[FieldSpec, ...]


class DocumentsFile(SpecModel):
    documents: tuple[DocumentSpec, ...]
