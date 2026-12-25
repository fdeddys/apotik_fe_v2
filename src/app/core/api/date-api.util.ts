/**
 * Centralized Date formatting utilities for apotik_be's 5 date format variants.
 * Avoids timezone drift issues from legacy NgbDateStruct serialization.
 */
export class DateApiUtil {
  private static pad(n: number): string {
    return String(n).padStart(2, '0');
  }

  /** Returns local date as YYYY-MM-DD (defaults to today) */
  static toYmd(date: Date = new Date()): string {
    return `${date.getFullYear()}-${this.pad(date.getMonth() + 1)}-${this.pad(date.getDate())}`;
  }

  /** Used by PO, Receiving, Return, Adjustment, Stock Mutation, History Stock */
  static toIsoWib(ymd: string): string {
    if (!ymd) return '';
    return `${ymd.substring(0, 10)}T00:00:00+07:00`;
  }

  /** End-of-day WIB timestamp so date range BETWEEN always captures full day */
  static toIsoWibEnd(ymd: string): string {
    if (!ymd) return '';
    return `${ymd.substring(0, 10)}T23:59:59+07:00`;
  }

  /** Used by Direct Sales Payment filter */
  static toDirectSalesStart(ymd: string): string {
    if (!ymd) return '';
    return `${ymd.substring(0, 10)} 00:00:00.000 +0700`;
  }

  static toDirectSalesEnd(ymd: string): string {
    if (!ymd) return '';
    return `${ymd.substring(0, 10)} 23:59:59.999 +0700`;
  }

  /** Used by Payment Supplier filter */
  static toPaymentSupplierStart(ymd: string): string {
    if (!ymd) return '';
    return `${ymd.substring(0, 10)} 00:00:00.000`;
  }

  static toPaymentSupplierEnd(ymd: string): string {
    if (!ymd) return '';
    return `${ymd.substring(0, 10)} 23:59:59.999`;
  }

  /** Used by Pelanggan tglMasuk */
  static toUtcIso(ymd: string): string | null {
    if (!ymd) return null;
    return `${ymd.substring(0, 10)}T00:00:00Z`;
  }

  /** Safely extracts YYYY-MM-DD from any ISO / DB date string for <input type="date"> */
  static parseToYmd(value?: string | null): string {
    if (!value) return '';
    return value.substring(0, 10);
  }
}
