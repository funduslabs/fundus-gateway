/** Which names an answer of the overview may show the viewer; where it may not, it shows ids. */
export interface IOverviewNames {
  /** Whether servers and tools are named: to who may manage or approve servers or use the kill switch. */
  readonly canNameServers: boolean;
  /** Whether virtual servers are named: to who may manage servers. */
  readonly canNameVirtualServers: boolean;
}
