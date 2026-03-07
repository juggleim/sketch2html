export function buildReport(inputPath, report) {
    return {
        inputPath,
        generatedAt: new Date().toISOString(),
        ...report
    };
}
//# sourceMappingURL=build-report.js.map