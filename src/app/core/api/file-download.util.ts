/**
 * Safe Blob helpers for PDF preview and Excel/CSV downloads with automatic URL cleanup.
 */
export class FileDownloadUtil {
  static openPdfBlob(blob: Blob): void {
    const pdfBlob = new Blob([blob], { type: 'application/pdf' });
    const url = window.URL.createObjectURL(pdfBlob);
    window.open(url, '_blank');
    // Revoke after browser tab has loaded the blob
    setTimeout(() => window.URL.revokeObjectURL(url), 60_000);
  }

  static downloadExcelBlob(blob: Blob, filename: string): void {
    const excelBlob = new Blob([blob], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    this.triggerDownload(excelBlob, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
  }

  static downloadCsvBlob(blob: Blob, filename: string): void {
    const csvBlob = new Blob([blob], { type: 'text/csv;charset=utf-8;' });
    this.triggerDownload(csvBlob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
  }

  private static triggerDownload(blob: Blob, filename: string): void {
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => window.URL.revokeObjectURL(url), 10_000);
  }
}
