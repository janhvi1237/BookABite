from decimal import Decimal
from uuid import uuid4

from flask import Blueprint, jsonify, request

from extensions import db
from models.owner_dues_payment import OwnerDuesPayment
from services.owner_billing_service import get_owner_billing_summary
from utils.auth import current_user, roles_required

owner_bp = Blueprint("owner", __name__, url_prefix="/api/owner")

PAYMENT_METHODS = {"upi", "card", "netbanking"}


@owner_bp.route("/billing", methods=["GET"])
@roles_required("owner", "admin")
def owner_billing():
    return jsonify(get_owner_billing_summary(current_user().user_id)), 200


@owner_bp.route("/billing/pay", methods=["POST"])
@roles_required("owner", "admin")
def pay_owner_dues():
    data = request.get_json(silent=True) or {}
    payment_method = str(data.get("payment_method", "")).lower()
    if payment_method not in PAYMENT_METHODS:
        return jsonify({
            "error": "payment_method must be one of: upi, card, netbanking"
        }), 400

    owner_id = current_user().user_id
    summary = get_owner_billing_summary(owner_id)
    if summary["amount_due"] <= 0:
        return jsonify({"error": "There are no outstanding dues to pay."}), 409

    payment = OwnerDuesPayment(
        owner_id=owner_id,
        amount=Decimal(str(summary["amount_due"])),
        payment_method=payment_method,
        reference=f"DEMO-{uuid4().hex[:12].upper()}",
        status="Success",
    )
    db.session.add(payment)
    db.session.commit()

    return jsonify({
        "message": "Demo payment successful. No real payment was processed.",
        "payment": payment.to_dict(),
        "billing": get_owner_billing_summary(owner_id),
    }), 201
