// ========================================
// dPCR FAS DASHBOARD
// ========================================

// Stores the opportunity data after the CSV loads
let allOpportunities = [];


// ========================================
// OPPORTUNITY STAGE RULES
// ========================================

// Order and Order Partially Won both count as wins
function isWon(stage) {
    const value = String(stage || "")
        .trim()
        .toLowerCase();

    return (
        value === "order" ||
        value === "order partially won"
    );
}


// These stages count as open pipeline
function isOpen(stage) {
    const value = String(stage || "")
        .trim()
        .toLowerCase();

    return [
        "universe",
        "above the funnel",
        "enter the funnel",
        "mid funnel",
        "best few - upside",
        "best few - forecastable"
    ].includes(value);
}


// Lost opportunities count as closed losses
function isLost(stage) {
    const value = String(stage || "")
        .trim()
        .toLowerCase();

    return value === "lost";
}


// ========================================
// DATE HELPERS
// ========================================

// Reads dates such as 11/23/2026
function parseDashboardDate(dateValue) {
    if (!dateValue) {
        return null;
    }

    const value = String(dateValue).trim();

    // Handles M/D/YYYY and MM/DD/YYYY
    const parts = value.split("/");

    if (parts.length === 3) {
        const month = Number(parts[0]);
        const day = Number(parts[1]);
        const year = Number(parts[2]);

        const validMonth =
            Number.isInteger(month) &&
            month >= 1 &&
            month <= 12;

        const validDay =
            Number.isInteger(day) &&
            day >= 1 &&
            day <= 31;

        const validYear =
            Number.isInteger(year) &&
            year >= 1900 &&
            year <= 2100;

        if (validMonth && validDay && validYear) {
            return {
                year: year,
                month: month,
                day: day,
                quarter: "Q" + Math.ceil(month / 3)
            };
        }
    }

    // Fallback for other valid date formats
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return null;
    }

    const month = date.getMonth() + 1;

    return {
        year: date.getFullYear(),
        month: month,
        day: date.getDate(),
        quarter: "Q" + Math.ceil(month / 3)
    };
}


// Returns year and quarter for a date
function getDateInfo(dateValue) {
    return parseDashboardDate(dateValue);
}


// ========================================
// NUMBER HELPERS
// ========================================

// Converts Salesforce currency text into a number
function parseNumber(value) {
    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return 0;
    }

    const originalValue = String(value).trim();

    const isNegative =
        originalValue.startsWith("(") &&
        originalValue.endsWith(")");

    const cleanedValue =
        originalValue.replace(/[$,\s()]/g, "");

    const number = Number(cleanedValue);

    if (!Number.isFinite(number)) {
        return 0;
    }

    return isNegative ? -number : number;
}


// Formats a number as US dollars
function formatCurrency(value) {
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0
    }).format(value);
}


// ========================================
// KPI CALCULATIONS
// ========================================

// Enabled Revenue:
// Amount (converted) for Order and Order Partially Won
function calculateEnabledRevenue(opportunities) {
    return opportunities
        .filter(row =>
            isWon(row["Opportunity Stage"])
        )
        .reduce((total, row) => {
            return (
                total +
                parseNumber(row["Amount (converted)"])
            );
        }, 0);
}


// Open Pipeline:
// Amount (converted) for open funnel stages
function calculateOpenPipeline(opportunities) {
    return opportunities
        .filter(row =>
            isOpen(row["Opportunity Stage"])
        )
        .reduce((total, row) => {
            return (
                total +
                parseNumber(row["Amount (converted)"])
            );
        }, 0);
}


// Weighted Revenue:
// Expected Revenue (converted) for open funnel stages
function calculateWeightedRevenue(opportunities) {
    return opportunities
        .filter(row =>
            isOpen(row["Opportunity Stage"])
        )
        .reduce((total, row) => {
            return (
                total +
                parseNumber(
                    row["Expected Revenue (converted)"]
                )
            );
        }, 0);
}


// WIN%:
// Wins divided by wins plus losses
function calculateWinRate(opportunities) {
    const wins = opportunities.filter(row =>
        isWon(row["Opportunity Stage"])
    ).length;

    const losses = opportunities.filter(row =>
        isLost(row["Opportunity Stage"])
    ).length;

    const totalClosed = wins + losses;

    if (totalClosed === 0) {
        return 0;
    }

    return (wins / totalClosed) * 100;
}


// ========================================
// CSV PARSER
// ========================================

// Handles quoted commas, quotation marks,
// and line breaks inside CSV fields
function parseCSVRows(csvText) {
    const rows = [];

    let row = [];
    let value = "";
    let insideQuotes = false;

    for (let i = 0; i < csvText.length; i++) {
        const character = csvText[i];
        const nextCharacter = csvText[i + 1];

        if (character === '"') {
            if (
                insideQuotes &&
                nextCharacter === '"'
            ) {
                value += '"';
                i++;
            } else {
                insideQuotes
