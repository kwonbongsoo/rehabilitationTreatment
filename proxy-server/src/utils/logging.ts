import { config } from '../config';

export class LoggingUtils {
  /**
   * 요청 헤더 로깅 (디버깅용)
   */
  static logRequestHeaders(req: Request, target: string): void {
    if (!config.enableRequestLogging) return;

    console.info(`📋 Request headers being sent to ${target}:`);
    req.headers.forEach((value, key) => {
      if (key.toLowerCase() === 'authorization') {
        console.info(`   ${key}: Bearer ${value.substring(7, 27)}...`);
      } else if (key.toLowerCase() === 'cookie') {
        console.info(`   ${key}: ${value.substring(0, 50)}...`);
      } else {
        console.info(`   ${key}: ${value}`);
      }
    });
  }

  /**
   * 라우팅 로깅
   */
  static logRouting(path: string, target: string, emoji: string): void {
    console.info(`${emoji} Routing ${target} request: ${path}`);
  }

  /**
   * 토큰 관련 로깅
   */
  static logTokenStatus(hasToken: boolean, isNewToken: boolean = false): void {
    if (hasToken && !isNewToken) {
      console.info('🔑 Found existing access token');
    } else if (hasToken && isNewToken) {
      console.info('Guest token issued successfully');
    } else if (!hasToken && isNewToken) {
      console.info('Failed to issue guest token');
    } else {
      console.info('🔑 No access token found, issuing guest token...');
    }
  }
}
