export type GiftVoucherPdfData = {
  code: string;
  credits: number;
  expires_at: string;
};

export function createGiftVoucherPdf(voucher: GiftVoucherPdfData): Promise<Buffer>;
