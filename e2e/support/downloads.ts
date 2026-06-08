import fs from "node:fs/promises";

import { expect, type Download, type Page } from "@playwright/test";

export async function expectDownload(page: Page, action: () => Promise<unknown>) {
  const [download] = await Promise.all([page.waitForEvent("download"), action()]);
  return download;
}

export async function expectPngDownload(page: Page, action: () => Promise<unknown>) {
  const download = await expectDownload(page, action);
  const bytes = await readDownload(download);

  expect(bytes.byteLength).toBeGreaterThan(20_000);
  expect(bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true);
  return download;
}

export async function expectPdfDownload(page: Page, action: () => Promise<unknown>) {
  const download = await expectDownload(page, action);
  const bytes = await readDownload(download);

  expect(bytes.byteLength).toBeGreaterThan(1_000);
  expect(bytes.subarray(0, 4).toString("utf8")).toBe("%PDF");
  return download;
}

async function readDownload(download: Download) {
  const downloadPath = await download.path();
  expect(downloadPath).toBeTruthy();
  return fs.readFile(downloadPath as string);
}
