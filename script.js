// dPCR FAS Dashboard
// KPI calculations will go here
// ========================================
// OPPORTUNITY CALCULATIONS
// ========================================
// Determines whether an opportunity is still open pipeline
function isOpen(stage) {
    const value = String(stage || "").trim().toLowerCase();

    return [
        "universe",
        "above the funnel",
        "enter the funnel",
        "mid funnel",
        "best few - upside",
        "best few - forecastable"
    ].includes(value);
}
// Determines whether an opportunity was lost
function isLost(stage) {
    const value = String(stage || "").trim().toLowerCase();

    return value === "lost";
}
// ========================================
// ENABLED REVENUE
// ========================================

// Adds the Amount for all won opportunities
function calculateEnabledRevenue(opportunities) {
    return opportunities
        .filter(row => isWon(row.["Opportunity Stage"]))
        .reduce((total, row) => {
            return total + Number(row.["Amount (converted)"] || 0);
        }, 0);
}
// ========================================
// OPEN PIPELINE REVENUE
// ========================================

// Adds Amount (converted) for all open opportunities
function calculateOpenPipeline(opportunities) {
    return opportunities
        .filter(row => isOpen(row["Opportunity Stage"]))
        .reduce((total, row) => {
            return total + Number(row["Amount (converted)"] || 0);
        }, 0);
}
// ========================================
// WEIGHTED REVENUE
// ========================================

// Adds Expected Revenue (converted) for all open opportunities
function calculateWeightedRevenue(opportunities) {
    return opportunities
        .filter(row => isOpen(row["Opportunity Stage"]))
        .reduce((total, row) => {
            return total + Number(row["Expected Revenue (converted)"] || 0);
        }, 0);
}
// ========================================
// WIN PERCENTAGE
// ========================================

// Calculates win rate using only completed opportunities
function calculateWinRate(opportunities) {

    // Count opportunities that were won
    const wins = opportunities.filter(row =>
        isWon(row["Opportunity Stage"])
    ).length;

    // Count opportunities that were lost
    const losses = opportunities.filter(row =>
        isLost(row["Opportunity Stage"])
    ).length;

    // Total completed opportunities
    const totalClosed = wins + losses;

    // Prevent division by zero
    if (totalClosed === 0) {
        return 0;
    }

    // Calculate WIN%
    return (wins / totalClosed) * 100;
}
