"""Disclaimer strings shared by the data pipeline and the API.

Kept dependency-free so the API can run without pandas/numpy installed.
"""

NET_UNSPENT_WARNING = (
    "Current-year net difference proxy. Does not fully account for opening balances, "
    "carryovers, or timing differences. Not an audited closing cash balance."
)

PROVINCIAL_CONTEXT_WARNING = (
    "Provincial poverty context — not municipality-specific poverty measurement."
)

GA_CONCENTRATION_WARNING = (
    "Exploratory reporting-granularity flag (>=95% booked under General Administration). "
    "Likely reflects lump-sum BLGF LIFT reporting rather than proven administrative overhead; "
    "verify disaggregated DILG FDP Form 11 records before administrative action."
)

CARRYOVER_WARNING = (
    "Values above 100% are retained because BLGF SEF sheets omit opening balances and LGUs "
    "legally draw down prior-year SEF carryovers."
)
