import {
  BookOpen,
  Briefcase,
  Clock,
  Code2,
  Coffee,
  Compass,
  Dumbbell,
  GraduationCap,
  Heart,
  Moon,
  Music,
  Sun,
} from 'lucide-react';

interface CategoryIconProps {
  name: string;
  className?: string;
}

export function CategoryIcon({ name, className = 'w-5 h-5' }: CategoryIconProps) {
  switch (name) {
    case 'moon':
      return <Moon className={className} />;
    case 'coffee':
      return <Coffee className={className} />;
    case 'code':
      return <Code2 className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'dumbbell':
      return <Dumbbell className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'sun':
      return <Sun className={className} />;
    case 'briefcase':
      return <Briefcase className={className} />;
    case 'music':
      return <Music className={className} />;
    case 'heart':
      return <Heart className={className} />;
    case 'graduation':
      return <GraduationCap className={className} />;
    default:
      return <Clock className={className} />;
  }
}
