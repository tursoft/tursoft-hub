import { useState, useEffect, useRef } from 'react';
import { useSnapshotState, type SnapshotCodec } from '@/hooks/use-snapshot-state';
import { Badge } from "@design/components/ui/badge";
import { Card, CardContent } from "@design/components/ui/card";
import { Button } from "@design/components/ui/button";
import { Calendar, Briefcase, GraduationCap, Code, ChevronRight, List, BarChart3, ZoomIn, ZoomOut } from "lucide-react";
import { projectsRepo } from '@/repositories/ProjectsRepo';
import { experienceRepo } from '@/repositories/ExperienceRepo';
import { educationRepo } from '@/repositories/EducationRepo';
import { companiesRepo } from '@/repositories/CompaniesRepo';
import ProjectDetailDialog from '@design/components/projects/ProjectDetailDialog';
import ExperienceDetailDialog from '@design/components/experiences/ExperienceDetailDialog';
import EducationDetailDialog from '@design/components/educations/EducationDetailDialog';
import type { ProjectEntry } from '@/models/Project';
import type { Experience } from '@/models/Experience';
import type { Education } from '@/models/Education';
import { parseDate } from '@/lib/datetimeutils';
import { getEntityColors, getEntityHexColor } from '@/lib/colors';

type TimelineItemType = 'project' | 'experience' | 'education';
type ViewMode = 'list' | 'timeline';
type ZoomLevel = 'year' | 'month' | 'day';

interface TimelineItem {
  id: string;
  type: TimelineItemType;
  title: string;
  subtitle?: string;
  description?: string;
  startDate: string;
  endDate: string | null;
  dateObj: Date;
  endDateObj: Date | null;
  category?: string;
  icon: typeof Briefcase;
  color: string;
  logoUrl?: string;
  data: ProjectEntry | Experience | Education;
}

const TIMELINE_ICONS: Record<TimelineItemType, typeof Briefcase> = {
  project: Code,
  experience: Briefcase,
  education: GraduationCap,
};

type EncodedTimelineItem = Omit<TimelineItem, 'icon' | 'dateObj' | 'endDateObj'> & {
  dateObj: string;
  endDateObj: string | null;
};

// Timeline items hold Date objects and icon components. The prerender snapshot stores
// the dates as ISO strings and rebuilds the icon from the item type. The full record in
// `data` is only needed by the detail dialogs and arrives with the live data right after
// load, so it is left out of the snapshot to keep the page small.
const timelineCodec: SnapshotCodec<TimelineItem[]> = {
  encode: (items) =>
    items.map(({ icon, dateObj, endDateObj, data, ...rest }): EncodedTimelineItem => ({
      ...rest,
      data: null as unknown as TimelineItem['data'],
      dateObj: dateObj.toISOString(),
      endDateObj: endDateObj ? endDateObj.toISOString() : null,
    })),
  decode: (data) =>
    (data as EncodedTimelineItem[]).map((it) => ({
      ...it,
      icon: TIMELINE_ICONS[it.type] ?? Calendar,
      dateObj: new Date(it.dateObj),
      endDateObj: it.endDateObj ? new Date(it.endDateObj) : null,
    })),
};

const TimelineSection = () => {
  const [items, setItems] = useSnapshotState<TimelineItem[]>('timeline.items', [], timelineCodec);
  const [isLoading, setIsLoading] = useSnapshotState('timeline.isLoading', true);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const [viewMode, setViewMode] = useState<ViewMode>('timeline');
  const [zoomLevel, setZoomLevel] = useState<ZoomLevel>('year');
  const timelineRef = useRef<HTMLDivElement>(null);

  // Dialog states
  const [selectedProject, setSelectedProject] = useState<ProjectEntry | null>(null);
  const [isProjectDialogOpen, setIsProjectDialogOpen] = useState(false);
  const [selectedExperience, setSelectedExperience] = useState<Experience | null>(null);
  const [isExperienceDialogOpen, setIsExperienceDialogOpen] = useState(false);
  const [selectedEducation, setSelectedEducation] = useState<Education | null>(null);
  const [isEducationDialogOpen, setIsEducationDialogOpen] = useState(false);

  const categories = [
    { value: 'All', label: 'All', icon: Calendar },
    { value: 'project', label: 'Projects', icon: Code },
    { value: 'experience', label: 'Experience', icon: Briefcase },
    { value: 'education', label: 'Education', icon: GraduationCap },
  ];

  useEffect(() => {
    const loadData = async () => {
      try {
        const [projects, experiences, educations] = await Promise.all([
          projectsRepo.getList(),
          experienceRepo.getList(),
          educationRepo.getList(),
        ]);

        const timelineItems: TimelineItem[] = [];

        // Collect all company codes
        const companyCodes = new Set<string>();
        experiences.forEach(exp => {
          if (exp.companyCode) companyCodes.add(exp.companyCode);
        });
        educations.forEach(edu => {
          if (edu.companyCode) companyCodes.add(edu.companyCode);
        });

        // Load company data
        const companyLogos: { [key: string]: string } = {};
        await Promise.all(
          Array.from(companyCodes).map(async (code) => {
            const company = await companiesRepo.getByCode(code);
            if (company?.photoUrl) {
              companyLogos[code] = company.photoUrl;
            }
          })
        );

        // Add projects
        projects.forEach((project) => {
          if (project.datePeriod?.startDate) {
            const startDate = parseDate(project.datePeriod.startDate);
            const endDate = project.datePeriod.endDate ? parseDate(project.datePeriod.endDate) : null;
            
            if (startDate) {
              timelineItems.push({
                id: `project-${project.code}`,
                type: 'project',
                title: project.title || '',
                subtitle: project.companyCode,
                description: project.summary,
                startDate: project.datePeriod.startDate,
                endDate: project.datePeriod.endDate || null,
                dateObj: startDate,
                endDateObj: endDate || new Date(),
                category: project.group,
                icon: Code,
                color: getEntityColors('project').text,
                logoUrl: project.photoUrl,
                data: project,
              });
            }
          }
        });

        // Add experiences (positions)
        experiences.forEach((experience) => {
          experience.positions?.forEach((position, index) => {
            if (position.startDate) {
              const startDate = parseDate(position.startDate);
              const endDate = position.endDate ? parseDate(position.endDate) : null;
              
              if (startDate) {
                timelineItems.push({
                  id: `experience-${experience.companyCode}-${index}`,
                  type: 'experience',
                  title: position.title || '',
                  subtitle: experience.companyCode,
                  description: position.summary,
                  startDate: position.startDate,
                  endDate: position.endDate || null,
                  dateObj: startDate,
                  endDateObj: endDate || new Date(),
                  icon: Briefcase,
                  color: getEntityColors('experience').text,
                  logoUrl: companyLogos[experience.companyCode || ''],
                  data: experience,
                });
              }
            }
          });
        });

        // Add educations
        educations.forEach((education) => {
          if (education.datePeriod?.startDate) {
            const startDate = parseDate(education.datePeriod.startDate);
            const endDate = education.datePeriod.endDate ? parseDate(education.datePeriod.endDate) : null;
            
            if (startDate) {
              timelineItems.push({
                id: `education-${education.code}`,
                type: 'education',
                title: education.department || '',
                subtitle: education.companyCode,
                description: education.summary,
                startDate: education.datePeriod.startDate,
                endDate: education.datePeriod.endDate || null,
                dateObj: startDate,
                endDateObj: endDate || new Date(),
                category: education.level,
                icon: GraduationCap,
                color: getEntityColors('education').text,
                logoUrl: companyLogos[education.companyCode || ''],
                data: education,
              });
            }
          }
        });

        // Sort by date (most recent first for list mode)
        timelineItems.sort((a, b) => b.dateObj.getTime() - a.dateObj.getTime());

        setItems(timelineItems);
      } catch (error) {
        console.error('Failed to load timeline data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, [setIsLoading, setItems]);

  const filteredItems = items.filter((item) => {
    if (selectedCategory === 'All') return true;
    return item.type === selectedCategory;
  });

  const toggleExpand = (id: string) => {
    setExpandedItems((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const formatDateRange = (startDate: string, endDate: string | null) => {
    const start = startDate.split('.')[2] || startDate;
    const end = endDate ? (endDate.split('.')[2] || endDate) : 'Present';
    return start === end ? start : `${start} - ${end}`;
  };

  const getCategoryCount = (category: string) => {
    if (category === 'All') return items.length;
    return items.filter((item) => item.type === category).length;
  };

  const getTypeLabel = (type: TimelineItemType) => {
    switch (type) {
      case 'project':
        return 'Project';
      case 'experience':
        return 'Experience';
      case 'education':
        return 'Education';
      default:
        return type;
    }
  };

  const getTypeBadgeVariant = (type: TimelineItemType): "default" | "secondary" | "destructive" | "outline" => {
    switch (type) {
      case 'project':
        return 'default';
      case 'experience':
        return 'secondary';
      case 'education':
        return 'outline';
      default:
        return 'outline';
    }
  };

  const handleItemClick = (item: TimelineItem) => {
    if (!item.data) return; // full record not loaded yet (prerender snapshot)
    switch (item.type) {
      case 'project':
        setSelectedProject(item.data as ProjectEntry);
        setIsProjectDialogOpen(true);
        break;
      case 'experience':
        setSelectedExperience(item.data as Experience);
        setIsExperienceDialogOpen(true);
        break;
      case 'education':
        setSelectedEducation(item.data as Education);
        setIsEducationDialogOpen(true);
        break;
    }
  };

  // Timeline mode calculations
  const getTimelineMetrics = () => {
    const startYear = 1995;
    const currentDate = new Date();
    const endYear = currentDate.getFullYear();
    const totalYears = endYear - startYear + 1;

    let pixelsPerUnit = 100; // Base pixels per year
    let timeUnit = 'year';
    let unitCount = totalYears;

    if (zoomLevel === 'month') {
      pixelsPerUnit = 50; // pixels per month
      timeUnit = 'month';
      unitCount = totalYears * 12;
    } else if (zoomLevel === 'day') {
      pixelsPerUnit = 2; // pixels per day
      timeUnit = 'day';
      unitCount = totalYears * 365;
    }

    const totalWidth = pixelsPerUnit * unitCount;

    return {
      startYear,
      endYear,
      totalYears,
      pixelsPerUnit,
      timeUnit,
      unitCount,
      totalWidth,
      startDate: new Date(startYear, 0, 1),
      endDate: currentDate,
    };
  };

  const calculateItemPosition = (item: TimelineItem, metrics: ReturnType<typeof getTimelineMetrics>) => {
    const startTime = item.dateObj.getTime();
    const endTime = item.endDateObj ? item.endDateObj.getTime() : new Date().getTime();
    const timelineStart = metrics.startDate.getTime();
    const timelineEnd = metrics.endDate.getTime();

    const totalTimelineMs = timelineEnd - timelineStart;
    const itemStartMs = startTime - timelineStart;
    const itemDurationMs = endTime - startTime;

    const left = (itemStartMs / totalTimelineMs) * metrics.totalWidth;
    const width = Math.max((itemDurationMs / totalTimelineMs) * metrics.totalWidth, 20); // Minimum 20px

    return { left, width };
  };

  const renderTimelineAxis = () => {
    const metrics = getTimelineMetrics();
    const markers: JSX.Element[] = [];

    if (zoomLevel === 'year') {
      for (let year = metrics.startYear; year <= metrics.endYear; year++) {
        const position = ((year - metrics.startYear) / metrics.totalYears) * metrics.totalWidth;
        markers.push(
          <div
            key={`year-${year}`}
            className="absolute top-0 h-full border-l border-border/30"
            style={{ left: `${position}px` }}
          >
            <div className="absolute -top-6 left-1 text-xs text-muted-foreground font-medium">
              {year}
            </div>
          </div>
        );
      }
    } else if (zoomLevel === 'month') {
      for (let year = metrics.startYear; year <= metrics.endYear; year++) {
        for (let month = 0; month < 12; month++) {
          const totalMonths = (year - metrics.startYear) * 12 + month;
          const position = (totalMonths / metrics.unitCount) * metrics.totalWidth;
          
          if (month === 0) {
            markers.push(
              <div
                key={`month-${year}-${month}`}
                className="absolute top-0 h-full border-l border-border"
                style={{ left: `${position}px` }}
              >
                <div className="absolute -top-6 left-1 text-xs text-muted-foreground font-bold">
                  {year}
                </div>
              </div>
            );
          } else {
            markers.push(
              <div
                key={`month-${year}-${month}`}
                className="absolute top-0 h-full border-l border-border/20"
                style={{ left: `${position}px` }}
              />
            );
          }
        }
      }
    } else if (zoomLevel === 'day') {
      // Show only year markers for day view (too many to show all)
      for (let year = metrics.startYear; year <= metrics.endYear; year++) {
        const totalDays = (year - metrics.startYear) * 365;
        const position = (totalDays / metrics.unitCount) * metrics.totalWidth;
        markers.push(
          <div
            key={`day-${year}`}
            className="absolute top-0 h-full border-l border-border"
            style={{ left: `${position}px` }}
          >
            <div className="absolute -top-6 left-1 text-xs text-muted-foreground font-bold">
              {year}
            </div>
          </div>
        );
      }
    }

    return markers;
  };

  const handleZoomIn = () => {
    if (zoomLevel === 'year') setZoomLevel('month');
    else if (zoomLevel === 'month') setZoomLevel('day');
  };

  const handleZoomOut = () => {
    if (zoomLevel === 'day') setZoomLevel('month');
    else if (zoomLevel === 'month') setZoomLevel('year');
  };

  if (isLoading) {
    return (
      <section id="timeline" className="section-pad bg-background">
        <div className="container mx-auto px-4">
          <div className="text-center">Loading timeline...</div>
        </div>
      </section>
    );
  }

  return (
    <section id="timeline" className="section-pad bg-background">
      <div className="container mx-auto px-4">
        {/* Section Header */}
        <div className="text-center mb-12 animate-fade-in">
          <Badge variant="outline" className="mb-4 border-primary/40 text-primary uppercase tracking-widest">Career Journey</Badge>
          <h2 className="text-4xl lg:text-5xl font-bold mb-6">
            Professional Timeline:
            <span className="bg-gradient-to-r from-[hsl(var(--navy-deep))] via-[hsl(var(--primary))] to-[hsl(var(--primary-light))] bg-clip-text text-transparent block lg:inline lg:ml-4">Career, Education and Projects</span>
          </h2>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            A chronological overview of my professional journey, education, and key projects
          </p>
        </div>

        {/* Category Filter and View Mode Toggle */}
        <div className="max-w-5xl mx-auto mb-12">
          <div className="flex flex-wrap gap-4 justify-between items-center ml-10 md:ml-16">
            {/* Category Filter - Left Aligned */}
            <div className="flex flex-wrap gap-2">
              {categories.map((category) => (
                <Button
                  key={category.value}
                  variant={selectedCategory === category.value ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setSelectedCategory(category.value)}
                  className="gap-2"
                >
                  <category.icon className="w-4 h-4" />
                  {category.label}
                  <Badge variant={selectedCategory === category.value ? 'secondary' : 'outline'}>
                    {getCategoryCount(category.value)}
                  </Badge>
                </Button>
              ))}
            </div>

            {/* View Mode Toggle and Zoom Controls - Right Aligned */}
            <div className="flex flex-wrap gap-2 items-center">
              {/* Zoom Controls (only visible in timeline mode) */}
              {viewMode === 'timeline' && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleZoomOut}
                    disabled={zoomLevel === 'year'}
                    className="gap-2"
                  >
                    <ZoomOut className="w-4 h-4" />
                    Zoom Out
                  </Button>
                  <Badge variant="secondary" className="px-4 py-2">
                    View: {zoomLevel === 'year' ? 'Years' : zoomLevel === 'month' ? 'Months' : 'Days'}
                  </Badge>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleZoomIn}
                    disabled={zoomLevel === 'day'}
                    className="gap-2"
                  >
                    <ZoomIn className="w-4 h-4" />
                    Zoom In
                  </Button>
                  <div className="w-px h-6 bg-border mx-1" />
                </>
              )}
              
              {/* View Mode Toggle */}
              <Button
                variant={viewMode === 'list' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setViewMode('list')}
                className="gap-2"
              >
                <List className="w-4 h-4" />
                List View
              </Button>
              <Button
                variant={viewMode === 'timeline' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setViewMode('timeline')}
                className="gap-2"
              >
                <BarChart3 className="w-4 h-4" />
                Timeline View
              </Button>
            </div>
          </div>
        </div>

        {/* Content - List or Timeline View */}
        {viewMode === 'list' ? (
          // LIST VIEW
          <div className="max-w-5xl mx-auto">
            <div className="relative">
              {/* Timeline line */}
              <div className="absolute left-4 md:left-8 top-0 bottom-0 w-0.5 bg-gradient-to-b from-primary via-primary/50 to-transparent" />

              {/* Timeline items */}
              <div className="space-y-8">
                {filteredItems.map((item, index) => {
                  const isExpanded = expandedItems.has(item.id);
                  const Icon = item.icon;

                  return (
                    <div
                      key={item.id}
                      className="relative animate-slide-in"
                      style={{ animationDelay: `${index * 0.05}s` }}
                    >
                      {/* Timeline dot */}
                      <div className="absolute left-4 md:left-8 -translate-x-1/2 w-4 h-4 rounded-full bg-background border-2 border-primary z-10" />

                      {/* Content card */}
                      <div className="ml-10 md:ml-16">
                        <Card 
                          className="group hover:border-primary/50 transition-all duration-300 hover:shadow-lg cursor-pointer"
                          onClick={() => handleItemClick(item)}
                        >
                          <CardContent className="p-6">
                            <div className="flex items-start gap-4">
                              {/* Logo or Icon */}
                              {item.logoUrl ? (
                                <div className="flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden flex items-center justify-center">
                                  <img loading="lazy" decoding="async" 
                                    src={item.logoUrl} 
                                    alt={item.title}
                                    className="w-full h-full object-contain"
                                    onError={(e) => {
                                      e.currentTarget.style.display = 'none';
                                    }}
                                  />
                                </div>
                              ) : (
                                <div className={`flex-shrink-0 w-16 h-16 rounded-lg bg-primary/10 flex items-center justify-center ${item.color}`}>
                                  <Icon className="w-8 h-8" />
                                </div>
                              )}

                              {/* Content */}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between gap-4 mb-2">
                                  <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1">
                                      <h3 className="text-lg font-semibold text-foreground group-hover:text-primary transition-colors">
                                        {item.title}
                                      </h3>
                                      <Badge variant={getTypeBadgeVariant(item.type)} className="text-xs">
                                        {getTypeLabel(item.type)}
                                      </Badge>
                                    </div>
                                    {item.subtitle && (
                                      <p className="text-sm text-muted-foreground">{item.subtitle}</p>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2 flex-shrink-0">
                                    <Badge variant="outline" className="text-xs whitespace-nowrap">
                                      <Calendar className="w-3 h-3 mr-1" />
                                      {formatDateRange(item.startDate, item.endDate)}
                                    </Badge>
                                    {item.category && (
                                      <Badge variant="secondary" className="text-xs">
                                        {item.category}
                                      </Badge>
                                    )}
                                  </div>
                                </div>

                                {item.description && (
                                  <>
                                    <p className={`text-sm text-muted-foreground mt-2 ${isExpanded ? '' : 'line-clamp-2'}`}>
                                      {item.description}
                                    </p>
                                    {item.description.length > 150 && (
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => toggleExpand(item.id)}
                                        className="mt-2 h-auto p-0 text-primary hover:text-primary/80"
                                      >
                                        {isExpanded ? 'Show less' : 'Show more'}
                                        <ChevronRight className={`w-4 h-4 ml-1 transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
                                      </Button>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      </div>
                    </div>
                  );
                })}
              </div>

              {filteredItems.length === 0 && (
                <div className="text-center py-12 text-muted-foreground">
                  No items found for the selected category.
                </div>
              )}
            </div>
          </div>
        ) : (
          // TIMELINE VIEW
          <div className="w-full">
            <div
              ref={timelineRef}
              className="relative overflow-x-auto overflow-y-hidden bg-card rounded-lg border border-border p-8"
              style={{ height: '400px' }}
            >
              <div className="relative" style={{ width: `${getTimelineMetrics().totalWidth}px`, height: '100%' }}>
                {/* Timeline axis */}
                <div className="absolute top-8 left-0 right-0 h-1 bg-gradient-to-r from-primary via-primary to-primary" />
                {renderTimelineAxis()}

                {/* Timeline items */}
                <div className="absolute top-20 left-0 right-0">
                  {(() => {
                    // Separate items by type
                    const educationItems = filteredItems.filter(item => item.type === 'education');
                    const experienceItems = filteredItems.filter(item => item.type === 'experience');
                    const projectItems = filteredItems.filter(item => item.type === 'project');
                    
                    // Helper function to check if two items overlap
                    const doItemsOverlap = (item1Pos: { left: number; width: number }, item2Pos: { left: number; width: number }) => {
                      const item1End = item1Pos.left + item1Pos.width;
                      const item2End = item2Pos.left + item2Pos.width;
                      return !(item1End <= item2Pos.left || item2End <= item1Pos.left);
                    };

                    // Helper function to find the best row for an item
                    const findBestRow = (itemPos: { left: number; width: number }, rowsOccupied: Array<Array<{ left: number; width: number }>>, startRow: number, maxRows: number) => {
                      for (let row = startRow; row < startRow + maxRows; row++) {
                        const itemsInRow = rowsOccupied[row] || [];
                        const hasOverlap = itemsInRow.some(occupiedItem => doItemsOverlap(itemPos, occupiedItem));
                        
                        if (!hasOverlap) {
                          return row;
                        }
                      }
                      // If all rows are occupied, use the last row anyway
                      return startRow + maxRows - 1;
                    };

                    const metrics = getTimelineMetrics();
                    const rowsOccupied: Array<Array<{ left: number; width: number }>> = [];
                    
                    // Process items and assign rows intelligently
                    const itemsWithRows = [...educationItems, ...experienceItems, ...projectItems].map((item) => {
                      const { left, width } = calculateItemPosition(item, metrics);
                      const itemPos = { left, width };
                      
                      let row = 0;
                      if (item.type === 'education') {
                        row = findBestRow(itemPos, rowsOccupied, 0, 1); // Only row 0 for education
                      } else if (item.type === 'experience') {
                        row = findBestRow(itemPos, rowsOccupied, 1, 1); // Only row 1 for experience
                      } else if (item.type === 'project') {
                        row = findBestRow(itemPos, rowsOccupied, 2, 3); // Rows 2, 3, 4 for projects
                      }
                      
                      // Mark this position as occupied in the assigned row
                      if (!rowsOccupied[row]) {
                        rowsOccupied[row] = [];
                      }
                      rowsOccupied[row].push(itemPos);
                      
                      return { item, row, left, width };
                    });
                    
                    return itemsWithRows.map(({ item, row, left, width }) => {
                      // Build tooltip content
                      const tooltipContent = [
                        item.title,
                        item.subtitle ? `(${item.subtitle})` : '',
                        formatDateRange(item.startDate, item.endDate),
                        item.category ? `Category: ${item.category}` : '',
                        item.description ? `\n${item.description.substring(0, 200)}${item.description.length > 200 ? '...' : ''}` : ''
                      ].filter(Boolean).join('\n');

                      return (
                        <div
                          key={item.id}
                          className="absolute group cursor-pointer"
                          style={{
                            left: `${left}px`,
                            width: `${width}px`,
                            top: `${row * 40}px`,
                          }}
                          title={tooltipContent}
                          onClick={() => handleItemClick(item)}
                        >
                          <div 
                            className="h-5 rounded transition-all duration-300 hover:scale-y-150 hover:shadow-lg hover:z-10 border-2 flex items-center px-1 overflow-hidden"
                            style={{
                              backgroundColor: getEntityHexColor(item.type),
                              borderColor: '#1e3a8a', // blue-900 for dark blue border
                            }}
                          >
                            <span className="text-xs font-medium text-white truncate whitespace-nowrap">
                              {item.title}
                            </span>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            </div>

            {filteredItems.length === 0 && (
              <div className="text-center py-12 text-muted-foreground">
                No items found for the selected category.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Detail Dialogs */}
      <ProjectDetailDialog
        project={selectedProject}
        isOpen={isProjectDialogOpen}
        onClose={() => {
          setIsProjectDialogOpen(false);
          setSelectedProject(null);
        }}
      />

      <ExperienceDetailDialog
        experience={selectedExperience}
        isOpen={isExperienceDialogOpen}
        onClose={() => {
          setIsExperienceDialogOpen(false);
          setSelectedExperience(null);
        }}
      />

      <EducationDetailDialog
        education={selectedEducation}
        isOpen={isEducationDialogOpen}
        onClose={() => {
          setIsEducationDialogOpen(false);
          setSelectedEducation(null);
        }}
      />
    </section>
  );
};

export default TimelineSection;
