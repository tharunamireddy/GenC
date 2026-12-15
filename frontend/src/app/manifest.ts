import type {MetadataRoute} from 'next';

export default function manifest():MetadataRoute.Manifest {
 return {name:'GenC',short_name:'GenC',start_url:'/',display:'standalone',theme_color:'#515af6',background_color:'#f6f8ff'};
}
