export enum ApiRoute {
  Projects = '/projects',
  OfficialExchangeRate = '/v1/dolares/oficial/ultimo',
}

export class ApiRoutes {
  static project(id: string): string { return `${ApiRoute.Projects}/${id}` }
}
