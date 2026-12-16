// app/actions/expenses.ts
'use server';

import { prisma } from '@/lib/prisma';
import { recordAuditLog, requireSession } from '@/lib/auth';
import { DailyExpense } from '@/types';
import { revalidatePath } from 'next/cache';

export async function createExpenseAction(
  expense: DailyExpense
): Promise<{ success: boolean; data?: DailyExpense; error?: string }> {
  try {
    const session = await requireSession();
    const amount = Math.max(0, Number(expense.amount) || 0);
    if (amount <= 0) {
      return { success: false, error: 'Expense amount must be greater than zero.' };
    }

    const created = await prisma.dailyExpense.create({
      data: {
        id: expense.id,
        date: expense.date,
        category: expense.category,
        description: expense.description.trim(),
        amount,
        paymentMethod: expense.paymentMethod,
        recordedBy: session.user.name,
        tellerRole: session.user.role,
        receiptRef: expense.receiptRef || null,
        synced: true
      }
    });

    await recordAuditLog({
      action: 'EXPENSE_RECORDED',
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      targetId: created.id,
      details: `Recorded expense "${created.description}" (${amount.toFixed(2)}).`,
      severity: 'info'
    });

    revalidatePath('/pos');
    return {
      success: true,
      data: {
        ...expense,
        amount,
        recordedBy: session.user.name,
        tellerRole: session.user.role,
        synced: true
      }
    };
  } catch (error: any) {
    console.error('[createExpenseAction] Error:', error);
    return { success: false, error: error.message || 'Failed to record expense in database' };
  }
}

export async function deleteExpenseAction(id: string): Promise<{ success: boolean; error?: string }> {
  try {
    const session = await requireSession(['admin', 'manager']);
    const existing = await prisma.dailyExpense.findUnique({ where: { id } });
    if (!existing) return { success: true };

    await prisma.dailyExpense.delete({ where: { id } });

    await recordAuditLog({
      action: 'EXPENSE_DELETED',
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
      targetId: id,
      details: `Removed expense "${existing.description}" (${existing.amount.toFixed(2)}).`,
      severity: 'warning'
    });

    revalidatePath('/pos');
    return { success: true };
  } catch (error: any) {
    console.error('[deleteExpenseAction] Error:', error);
    return { success: false, error: error.message || 'Failed to delete expense' };
  }
}
