"""
استثناءات مخصصة لنظام الطلبات والاسترداد
Custom Exceptions for Orders and Refunds
"""


class RefundError(Exception):
    """خطأ عام في الاسترداد"""
    pass


class InsufficientBalanceError(RefundError):
    """الرصيد غير كافٍ للاسترداد"""
    def __init__(self, owner_type: str, owner_id: str, required: float, available: float):
        self.owner_type = owner_type
        self.owner_id = owner_id
        self.required = required
        self.available = available
        message = (
            f"{owner_type} {owner_id} has insufficient balance: "
            f"required {required}, available {available}"
        )
        super().__init__(message)


class TapRefundFailedError(RefundError):
    """فشل استرجاع المبلغ من Tap"""
    def __init__(self, charge_id: str, amount: float, reason: str):
        self.charge_id = charge_id
        self.amount = amount
        self.reason = reason
        message = f"Tap refund failed for charge {charge_id}: {reason}"
        super().__init__(message)


class RefundDistributionNotFoundError(RefundError):
    """RefundDistribution غير موجود"""
    def __init__(self, recipient_type: str):
        self.recipient_type = recipient_type
        message = f"RefundDistribution not found for recipient type: {recipient_type}"
        super().__init__(message)


class RefundAlreadyProcessedError(RefundError):
    """الاسترداد تم معالجته مسبقاً"""
    def __init__(self, refund_id: str, current_status: str):
        self.refund_id = refund_id
        self.current_status = current_status
        message = f"Refund {refund_id} already processed with status: {current_status}"
        super().__init__(message)

