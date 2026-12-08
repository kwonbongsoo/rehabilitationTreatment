import { EnvValidationError, EnvValidator } from '../utils/envValidator';

const env = process.env as Record<string, string | undefined>;

const catchValidationError = (run: () => void): EnvValidationError => {
  try {
    run();
  } catch (error) {
    return error as EnvValidationError;
  }
  throw new Error('오류가 발생하지 않았습니다');
};

describe('EnvValidator', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    jest.spyOn(console, 'info').mockImplementation(() => undefined);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    for (const key of Object.keys(env)) {
      if (!(key in originalEnv)) {
        delete env[key];
      }
    }
    Object.assign(env, originalEnv);
    jest.restoreAllMocks();
  });

  describe('validate', () => {
    it('필수 환경변수가 모두 있으면 통과한다', () => {
      env.TEST_A = 'a';
      env.TEST_B = 'b';

      expect(() => EnvValidator.validate({ required: ['TEST_A', 'TEST_B'] })).not.toThrow();
    });

    it('누락된 필수 환경변수 이름을 모아 오류로 던진다', () => {
      env.TEST_A = 'a';
      delete env.TEST_B;
      delete env.TEST_C;

      const error = catchValidationError(() =>
        EnvValidator.validate({ required: ['TEST_A', 'TEST_B', 'TEST_C'] }),
      );

      expect(error).toBeInstanceOf(EnvValidationError);
      expect(error.missingVars).toEqual(['TEST_B', 'TEST_C']);
      expect(error.message).toContain('TEST_B, TEST_C');
    });

    it('공백만 있는 값은 누락으로 본다', () => {
      env.TEST_A = '   ';

      expect(() => EnvValidator.validate({ required: ['TEST_A'] })).toThrow(EnvValidationError);
    });

    it('현재 환경에 해당하는 목록만 추가로 검사한다', () => {
      env.NODE_ENV = 'production';
      delete env.PROD_ONLY;
      delete env.DEV_ONLY;

      const error = catchValidationError(() =>
        EnvValidator.validate({ production: ['PROD_ONLY'], development: ['DEV_ONLY'] }),
      );

      expect(error.missingVars).toEqual(['PROD_ONLY']);
    });

    it('NODE_ENV 가 없으면 development 로 본다', () => {
      delete env.NODE_ENV;
      delete env.DEV_ONLY;

      expect(() => EnvValidator.validate({ development: ['DEV_ONLY'] })).toThrow(
        EnvValidationError,
      );
    });

    it('프로덕션에서는 로그에 변수 이름을 남기지 않는다', () => {
      env.NODE_ENV = 'production';
      delete env.SECRET_NAME;

      expect(() => EnvValidator.validate({ required: ['SECRET_NAME'] })).toThrow();

      const logged = (console.error as jest.Mock).mock.calls.flat().join(' ');
      expect(logged).not.toContain('SECRET_NAME');
    });

    it('선택 환경변수가 없으면 기본값을 넣고, 있으면 그대로 둔다', () => {
      delete env.OPT_MISSING;
      env.OPT_PRESENT = 'custom';

      EnvValidator.validate({ optional: { OPT_MISSING: 'default', OPT_PRESENT: 'default' } });

      expect(env.OPT_MISSING).toBe('default');
      expect(env.OPT_PRESENT).toBe('custom');
    });
  });

  describe('validatePattern', () => {
    it('패턴에 맞지 않으면 오류를 던진다', () => {
      env.TEST_A = 'abc';

      expect(() => EnvValidator.validatePattern('TEST_A', /^\d+$/)).toThrow(EnvValidationError);
      expect(() => EnvValidator.validatePattern('TEST_A', /^\d+$/, '숫자만')).toThrow('숫자만');
    });

    it('패턴에 맞거나 값이 없으면 통과한다', () => {
      env.TEST_A = '123';
      delete env.TEST_B;

      expect(() => EnvValidator.validatePattern('TEST_A', /^\d+$/)).not.toThrow();
      expect(() => EnvValidator.validatePattern('TEST_B', /^\d+$/)).not.toThrow();
    });
  });

  describe('validateEnum', () => {
    it('허용 목록에 없는 값이면 오류를 던진다', () => {
      env.TEST_A = 'staging';

      expect(() => EnvValidator.validateEnum('TEST_A', ['development', 'production'])).toThrow(
        'development, production',
      );
    });

    it('허용 목록에 있으면 통과한다', () => {
      env.TEST_A = 'production';

      expect(() =>
        EnvValidator.validateEnum('TEST_A', ['development', 'production']),
      ).not.toThrow();
    });
  });

  describe('validateNumber', () => {
    it('숫자가 아니면 오류를 던진다', () => {
      env.TEST_A = 'abc';

      expect(() => EnvValidator.validateNumber('TEST_A')).toThrow('숫자여야 합니다');
    });

    it('최솟값과 최댓값 범위를 검사한다', () => {
      env.TEST_A = '5';

      expect(() => EnvValidator.validateNumber('TEST_A', 10)).toThrow('10 이상');
      expect(() => EnvValidator.validateNumber('TEST_A', 1, 3)).toThrow('3 이하');
      expect(() => EnvValidator.validateNumber('TEST_A', 1, 10)).not.toThrow();
    });
  });

  describe('validateUrl', () => {
    it('URL 형식이 아니면 오류를 던진다', () => {
      env.TEST_A = 'not a url';

      expect(() => EnvValidator.validateUrl('TEST_A')).toThrow(EnvValidationError);
    });

    it('URL 형식이면 통과한다', () => {
      env.TEST_A = 'http://localhost:3000/api';

      expect(() => EnvValidator.validateUrl('TEST_A')).not.toThrow();
    });
  });

  describe('validateSecret', () => {
    it('최소 길이보다 짧으면 오류를 던진다', () => {
      env.TEST_A = 'short-secret';

      expect(() => EnvValidator.validateSecret('TEST_A')).toThrow('최소 32자');
      expect(() => EnvValidator.validateSecret('TEST_A', 8)).not.toThrow();
    });

    it.each([
      ['흔한 접두어로 시작', 'test' + 'x7Kq'.repeat(8)],
      ['같은 문자 반복', 'a'.repeat(40)],
    ])('취약한 값(%s)이면 오류를 던진다', (_label, value) => {
      env.TEST_A = value;

      expect(() => EnvValidator.validateSecret('TEST_A')).toThrow('보안에 취약');
    });

    it('충분히 길고 취약한 패턴이 아니면 통과한다', () => {
      env.TEST_A = 'x7Kq9mZp2Lw4Rt6Yb8Nc1Vd3Fg5Hj0Sa';

      expect(() => EnvValidator.validateSecret('TEST_A')).not.toThrow();
    });
  });
});
