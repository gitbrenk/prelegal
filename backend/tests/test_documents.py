"""The document catalog, checked against the real templates/documents.json."""

import re
from pathlib import Path

import pytest

from app.core.config import BACKEND_DIR
from app.services.documents import Catalog, all_fields, fields_for_document, party_fields

TEMPLATES_DIR = BACKEND_DIR.parent / "templates"


@pytest.fixture(scope="module")
def catalog() -> Catalog:
    return Catalog.load(TEMPLATES_DIR / "documents.json")


def test_catalog_has_every_template(catalog: Catalog) -> None:
    # Every catalog template except the NDA cover page, which the app generates.
    listed = re.findall(
        r'"filename": "templates/([^"]+)"', (TEMPLATES_DIR.parent / "catalog.json").read_text()
    )
    expected = {name for name in listed if name != "Mutual-NDA-coverpage.md"}
    assert {doc.template for doc in catalog.documents.values()} == expected
    assert len(catalog.documents) == 11
    for doc in catalog.documents.values():
        assert (TEMPLATES_DIR / doc.template).is_file()


def test_field_keys_are_unique_within_each_document(catalog: Catalog) -> None:
    for doc in catalog.documents.values():
        keys = [field.key for field in all_fields(doc)]
        assert len(keys) == len(set(keys)), doc.id


def test_shared_keys_mean_the_same_thing(catalog: Catalog) -> None:
    # A key used by several documents must keep its label, or carrying it over would mislead.
    labels: dict[str, set[str]] = {}
    for doc in catalog.documents.values():
        for field in doc.fields:
            labels.setdefault(field.key, set()).add(field.label)
    assert {key: names for key, names in labels.items() if len(names) > 1} == {}


def test_party_fields_use_the_document_roles(catalog: Catalog) -> None:
    fields = party_fields(catalog.documents["cloud-service-agreement"])
    assert [field.key for field in fields][:4] == [
        "party1Company",
        "party1Name",
        "party1Title",
        "party1NoticeAddress",
    ]
    assert fields[0].label == "Provider Company"
    assert fields[4].label == "Customer Company"


def test_fields_for_document_starts_from_defaults(catalog: Catalog) -> None:
    fields = fields_for_document(catalog.documents["mutual-nda"], {})
    assert fields["purpose"].startswith("Evaluating whether")
    assert fields["governingLaw"] == ""
    assert fields["party2Company"] == ""


def test_fields_for_document_carries_shared_values(catalog: Catalog) -> None:
    nda = fields_for_document(
        catalog.documents["mutual-nda"],
        {"party1Company": "Acme", "governingLaw": "Delaware", "purpose": ""},
    )
    assert nda["purpose"] == ""  # a value the user cleared stays cleared

    csa = fields_for_document(catalog.documents["cloud-service-agreement"], nda)
    assert csa["party1Company"] == "Acme"
    assert csa["governingLaw"] == "Delaware"
    assert "purpose" not in csa
    assert csa["subscriptionPeriod"] == ""


def test_missing_catalog_fails_loudly(tmp_path: Path) -> None:
    with pytest.raises(FileNotFoundError):
        Catalog.load(tmp_path / "missing.json")
