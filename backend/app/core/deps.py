"""Dependencies shared by several routers."""

from typing import Annotated

from fastapi import Depends, Request

from app.services.documents import Catalog


def get_catalog(request: Request) -> Catalog:
    catalog: Catalog = request.app.state.catalog
    return catalog


CatalogDep = Annotated[Catalog, Depends(get_catalog)]
