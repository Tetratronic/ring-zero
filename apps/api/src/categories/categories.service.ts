import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class CategoriesService {
    constructor(private readonly prisma: PrismaService) {}

    async findAll() {
        return this.prisma.category.findMany({
            orderBy: { name : 'asc'},
        });
    }

    async findBySlug(slug: string){
        const category = await this.prisma.category.findUnique({
            where : { slug },
        });
        if (!category){
            throw new NotFoundException('category not found');
        }
        return category;
    }

}