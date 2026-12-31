import { Request, Response } from 'express';
import { reportQuerySchema } from './reports.schema';
import { getDailyReport, getMonthToDateReport, getMonthlyReport } from './reports.service';

export async function getDailyReportController(req: Request, res: Response) {
  const { date } = reportQuerySchema.parse(req.query);
  const report = await getDailyReport(req.user.id, date);
  res.status(200).json({ message: 'Daily report retrieved successfully.', data: report });
}

export async function getMonthToDateReportController(req: Request, res: Response) {
  const { date } = reportQuerySchema.parse(req.query);
  const report = await getMonthToDateReport(req.user.id, date);
  res.status(200).json({ message: 'Month-to-date report retrieved successfully.', data: report });
}

export async function getMonthlyReportController(req: Request, res: Response) {
  const { date } = reportQuerySchema.parse(req.query);
  const report = await getMonthlyReport(req.user.id, date);
  res.status(200).json({ message: 'Monthly report retrieved successfully.', data: report });
}
