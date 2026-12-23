import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IrRemote } from './entities/ir-remote.entity';
import { IrButton } from './entities/ir-button.entity';
import { IrService } from './ir.service';
import { IrDeviceService } from './ir-device.service';
import { IrController } from './ir.controller';
import { IrAccessKey } from './entities/ir-access-key.entity';
import { IrAccessService } from './ir-access.service';
import { IrPublicController } from './ir-public.controller';

@Module({
  imports: [TypeOrmModule.forFeature([IrRemote, IrButton, IrAccessKey])],
  providers: [IrService, IrDeviceService, IrAccessService],
  controllers: [IrController, IrPublicController],
})
export class IrModule {}
