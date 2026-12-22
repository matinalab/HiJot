import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import type { Request, Response, NextFunction } from 'express';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);

  // 设置全局API前缀
  app.setGlobalPrefix('api');

  // 启用CORS
  app.enableCors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    credentials: true,
  });

  const token = process.env.HIJOT_TOKEN;
  if (token) {
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.get('Authorization') !== 'Bearer ' + token) {
        res.sendStatus(401);
        return;
      }
      next();
    });
  }

  // 启用全局验证管道
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  // 注册全局异常过滤器
  app.useGlobalFilters(new HttpExceptionFilter());

  // 注册全局响应转换拦截器
  app.useGlobalInterceptors(new TransformInterceptor());

  await app.listen(Number(process.env.PORT ?? 3000), '127.0.0.1');
  const { port } = app.getHttpServer().address();
  process.send?.({ port });
  logger.log('API: http://127.0.0.1:' + port + '/api');
}

if (process.connected) {
  process.once('disconnect', () => process.exit(0));
}
bootstrap();
