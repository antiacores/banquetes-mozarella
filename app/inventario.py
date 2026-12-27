"""
Único lugar que cambia las existencias por una baja.

La base de datos ya no lo hace con triggers
(ver database/12_quitar_triggers_existencias.sql).
"""
from sqlalchemy.orm import Session

from app import models


def _articulo_bloqueado(db: Session, id_articulo: int):
    """Lee el artículo y lo aparta hasta el commit, para que dos bajas a la vez no se pisen."""
    db.flush()  # guarda lo pendiente de esta sesión antes de volver a leer
    return (
        db.query(models.Articulo)
        .filter(models.Articulo.id_articulo == id_articulo)
        .populate_existing()
        .with_for_update()
        .first()
    )


def descontar_baja(db: Session, id_articulo: int, cantidad: int):
    """Quita del inventario piezas que ya no existen. Devuelve el artículo o None."""
    articulo = _articulo_bloqueado(db, id_articulo)
    if articulo:
        articulo.cantidad_total      = max(0, articulo.cantidad_total - cantidad)
        articulo.cantidad_disponible = max(0, articulo.cantidad_disponible - cantidad)
    return articulo


def revertir_baja(db: Session, id_articulo: int, cantidad: int):
    """Regresa al inventario las piezas de una baja aprobada que se eliminó."""
    articulo = _articulo_bloqueado(db, id_articulo)
    if articulo:
        articulo.cantidad_total      += cantidad
        articulo.cantidad_disponible += cantidad
    return articulo
