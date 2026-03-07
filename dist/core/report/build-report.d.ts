import type { VectorPathOverflowReport } from '../inspect/analyze-vector-overflow.js';
export interface BuildReport {
    inputPath: string;
    generatedAt: string;
    pageCount: number;
    artboardCount: number;
    assets: {
        png: number;
        svg: number;
        font: number;
    };
    vectorPathOverflow?: VectorPathOverflowReport;
    warnings: string[];
}
export declare function buildReport(inputPath: string, report: Omit<BuildReport, 'inputPath' | 'generatedAt'>): BuildReport;
