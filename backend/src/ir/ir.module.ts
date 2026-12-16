import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IrRemote } from './entities/ir-remote.entity';
import { IrButton } from './entities/ir-button.entity';
import { IrService } from './ir.service';
import { IrDeviceService } from './ir-device.service';
import { IrController } from './ir.controller';

@Module({
  imports: [TypeOrmModule.forFeature([IrRemote, IrButton])],
  providers: [IrService, IrDeviceService],
  controllers: [IrController],
})
export class IrModule {}
