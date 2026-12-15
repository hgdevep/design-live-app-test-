export interface QrRedirectRepository {
  resolve(code: string): Promise<string | null>
}
