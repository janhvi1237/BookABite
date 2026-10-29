from decimal import Decimal

from extensions import db
from models.booking import Booking
from models.owner_dues_payment import OwnerDuesPayment
from models.restaurant import Restaurant


def get_owner_billing_totals(owner_id):
    restaurant_ids = [
        restaurant_id
        for (restaurant_id,) in db.session.query(Restaurant.restaurant_id)
        .filter_by(owner_id=owner_id)
        .all()
    ]
    total_fees = (
        db.session.query(db.func.sum(Booking.owner_fee))
        .filter(
            Booking.restaurant_id.in_(restaurant_ids),
            Booking.owner_fee > 0,
        )
        .scalar()
        if restaurant_ids
        else None
    )
    paid_total = (
        db.session.query(db.func.sum(OwnerDuesPayment.amount))
        .filter_by(owner_id=owner_id, status="Success")
        .scalar()
    )
    completed_count = (
        Booking.query.filter(
            Booking.restaurant_id.in_(restaurant_ids),
            Booking.status == "Completed",
        ).count()
        if restaurant_ids
        else 0
    )
    total_fees = Decimal(str(total_fees or 0))
    paid_total = Decimal(str(paid_total or 0))
    return {
        "total_fees": total_fees,
        "paid_total": paid_total,
        "amount_due": max(total_fees - paid_total, Decimal("0.00")),
        "completed_bookings": completed_count,
    }


def get_owner_billing_summary(owner_id):
    totals = get_owner_billing_totals(owner_id)
    payments = (
        OwnerDuesPayment.query.filter_by(owner_id=owner_id)
        .order_by(OwnerDuesPayment.created_at.desc(), OwnerDuesPayment.payment_id.desc())
        .all()
    )
    return {
        "total_fees": round(float(totals["total_fees"]), 2),
        "paid_total": round(float(totals["paid_total"]), 2),
        "amount_due": round(float(totals["amount_due"]), 2),
        "completed_bookings": totals["completed_bookings"],
        "payments": [payment.to_dict() for payment in payments],
        "currency": "INR",
        "is_demo": True,
    }
