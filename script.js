// dPCR FAS Dashboard
// KPI calculations will go here
// ========================================
// OPPORTUNITY CALCULATIONS
// ========================================

// Determines whether an opportunity counts as a win
function isWon(stage) {
    const value = String(stage || "").trim().toLowerCase();

    return value === "closed won" ||
           value === "order partially won";
}
