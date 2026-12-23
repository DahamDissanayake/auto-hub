import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { IrAccessService } from './ir-access.service';

@Injectable()
export class IrKeyGuard implements CanActivate {
  constructor(private readonly access: IrAccessService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const raw = ctx.switchToHttp().getRequest().headers?.['x-ir-key'];
    if (!(await this.access.verify(typeof raw === 'string' ? raw : undefined))) {
      throw new UnauthorizedException('Invalid or cancelled key');
    }
    return true;
  }
}
