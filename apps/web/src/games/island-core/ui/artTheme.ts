import { Art as ArtCat } from './art';
import { ArtClassic } from './artClassic';

let activeSkin = 'cat_patisserie';

export function setIslandSkin(skin?: string): void {
  activeSkin = skin === 'classic_grid' ? 'classic_grid' : 'cat_patisserie';
}

export function getIslandSkin(): string {
  return activeSkin;
}

function lib(): any {
  return activeSkin === 'classic_grid' ? ArtClassic : ArtCat;
}

export const Art: any = {
  logo: (a?: any, b?: any) => lib().logo(a, b),
  mascot: (a?: any, b?: any) => lib().mascot(a, b),
  icon: (a?: any, b?: any) => lib().icon(a, b),
  tabIcon: (a?: any, b?: any) => lib().tabIcon(a, b),
  roleIcon: (a?: any, b?: any) => lib().roleIcon(a, b),
  catFace: (a?: any, b?: any) => lib().catFace(a, b),
  tileIcon: (a?: any, b?: any) => lib().tileIcon(a, b),
  buildingIcon: (a?: any, b?: any) => lib().buildingIcon(a, b),
  goodIcon: (a?: any, b?: any) => lib().goodIcon(a, b),
  shipIcon: (a?: any, b?: any) => lib().shipIcon(a, b),
  miscIcon: (a?: any, b?: any) => lib().miscIcon(a, b),
  deco: (a?: any, b?: any) => lib().deco(a, b),
  townIcon: (a?: any, b?: any) => lib().townIcon(a, b),
  badgeStar: (a?: any, b?: any) => lib().badgeStar(a, b),
  badgeFlower: (a?: any, b?: any) => lib().badgeFlower(a, b),
  flagMini: (a?: any, b?: any) => lib().flagMini(a, b),
  islandScene: (a?: any, b?: any) => lib().islandScene(a, b),
  handArt: (a?: any, b?: any) => lib().handArt(a, b),
};
