export type Provider = {
  id: string;
  name: string;
  category: string;
  location: string;
  price?: number;
  rating: number | null;
  image: string;
  description: string;
  available_days?: string;
  available_start?: string;
  available_end?: string;
  images?: string[];
  created_at?: string;
};

export type Product = {
  id: string;
  name: string;
  category: string;
  price: number;
  seller: string;
  image: string;
  description?: string;
  in_stock?: boolean;
  stock_count?: number;
  images?: string[];
  created_at?: string;
};

export type CreateProviderInput = {
  name: string;
  category: string;
  location: string;
  description: string;
  image: string;
  price?: number;
  available_days?: string;
  available_start?: string;
  available_end?: string;
  images?: string[];
};

export type CreateProductInput = {
  name: string;
  category: string;
  price: number;
  seller: string;
  image: string;
  images?: string[];
  description?: string;
};

export type MyListings = {
  providers: Provider[];
  products: Product[];
};

export const categories = [
  "Hair & Beauty",
  "Nail techs",
  "Shoes",
  "Clothes",
  "Software Designers",
  "Web Designers",
  "Graphic Designers",
  "Interior Designers",
];

export const categoryImages: Record<string, string> = {
  "Hair & Beauty":
    "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=400&auto=format&fit=crop",
  "Nail techs":
    "https://images.unsplash.com/photo-1604654894610-df63bc536371?w=400&auto=format&fit=crop",
  "Shoes":
    "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400&auto=format&fit=crop",
  "Clothes":
    "https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?w=400&auto=format&fit=crop",
  "Software Designers":
    "https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=400&auto=format&fit=crop",
  "Web Designers":
    "https://images.unsplash.com/photo-1547658719-da2b51169166?w=400&auto=format&fit=crop",
  "Graphic Designers":
    "https://images.unsplash.com/photo-1558655146-d09347e92766?w=400&auto=format&fit=crop",
  "Interior Designers":
    "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?w=400&auto=format&fit=crop",
};

export const providers: Provider[] = [
  {
    id: "p1",
    name: "Amani Hair Studio",
    category: "Hair & Beauty",
    location: "Westlands",
    price: 1500,
    rating: 4.9,
    image: "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=800",
    description: "Protective styles, cuts and occasion looks.",
    available_days: "Mon,Tue,Wed,Thu,Fri,Sat",
    available_start: "09:00",
    available_end: "18:00",
  },
  {
    id: "p2",
    name: "Nia Nail Lounge",
    category: "Nail techs",
    location: "Kilimani",
    price: 1500,
    rating: 4.8,
    image: "https://images.unsplash.com/photo-1604654894610-df63bc536371?w=800",
    description: "Gel, acrylic and clean minimalist nail art.",
    available_days: "Mon,Tue,Wed,Thu,Fri,Sat",
    available_start: "10:00",
    available_end: "19:00",
  },
  {
    id: "p3",
    name: "Sole Culture KE",
    category: "Shoes",
    location: "CBD",
    price: 1500,
    rating: 4.7,
    image: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800",
    description: "Curated sneakers and everyday footwear.",
    available_days: "Mon,Tue,Wed,Thu,Fri,Sat",
    available_start: "09:00",
    available_end: "17:00",
  },
  {
    id: "p4",
    name: "Malaika Threads",
    category: "Clothes",
    location: "Lavington",
    price: 1500,
    rating: 4.9,
    image: "https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?w=800",
    description: "Made-to-measure pieces for every occasion.",
    available_days: "Mon,Tue,Wed,Thu,Fri",
    available_start: "09:00",
    available_end: "16:00",
  },
  {
    id: "p5",
    name: "Victor Software Studio",
    category: "Software Designers",
    location: "Remote",
    price: 1500,
    rating: 5,
    image: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=800",
    description: "Custom software design, MVPs and product architecture.",
    available_days: "Mon,Tue,Wed,Thu,Fri",
    available_start: "09:00",
    available_end: "17:00",
  },
  {
    id: "p6",
    name: "Victor Web Studio",
    category: "Web Designers",
    location: "Remote",
    price: 1500,
    rating: 5,
    image: "https://images.unsplash.com/photo-1547658719-da2b51169166?w=800",
    description: "Modern websites, landing pages and web apps.",
    available_days: "Mon,Tue,Wed,Thu,Fri",
    available_start: "09:00",
    available_end: "17:00",
  },
  {
    id: "p7",
    name: "Victor Graphic Studio",
    category: "Graphic Designers",
    location: "Remote",
    price: 1500,
    rating: 5,
    image: "https://images.unsplash.com/photo-1558655146-d09347e92766?w=800",
    description: "Logos, brand identity, packaging and social creatives.",
    available_days: "Mon,Tue,Wed,Thu,Fri",
    available_start: "09:00",
    available_end: "17:00",
  },
  {
    id: "p8",
    name: "Victor Interiors",
    category: "Interior Designers",
    location: "Nairobi",
    price: 1500,
    rating: 5,
    image: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?w=800",
    description: "Space planning, home and office interior design.",
    available_days: "Mon,Tue,Wed,Thu,Fri,Sat",
    available_start: "09:00",
    available_end: "18:00",
  },
];

export const products: Product[] = [
  {
    id: "i1",
    name: "Leather Everyday Loafers",
    category: "Shoes",
    price: 4200,
    seller: "Sole Culture KE",
    image: "https://images.unsplash.com/photo-1614252369475-531eba835eb1?w=800",
    description: "",
  },
  {
    id: "i2",
    name: "Linen Two-Piece Set",
    category: "Clothes",
    price: 6800,
    seller: "Malaika Threads",
    image: "https://images.unsplash.com/photo-1596755389378-c31d21fd1273?w=800",
    description: "",
  },
  {
    id: "i3",
    name: "Custom Brand Identity",
    category: "Graphic Designers",
    price: 15000,
    seller: "Pixel & Line",
    image: "https://images.unsplash.com/photo-1561070791-2526d30994b5?w=800",
    description: "",
  },
  {
    id: "i4",
    name: "Premium Sneaker Care Kit",
    category: "Shoes",
    price: 1800,
    seller: "Sole Culture KE",
    image: "https://images.unsplash.com/photo-1552346154-21d32810aba3?w=800",
    description: "",
  },
];