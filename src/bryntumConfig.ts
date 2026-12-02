import { ProjectModel, TaskModel, type GanttConfig } from '@bryntum/gantt-enterprise';
import type { TreeGridConfig } from '@bryntum/grid-enterprise';
import type { TaskBoardConfig } from '@bryntum/taskboard-enterprise';
import { DateHelper, Model } from '@bryntum/core-enterprise';

// Type alias for taskboard column
type TaskBoardColumnInfo = { color: string; text: string };

// Extend Gantt to include taskBoard reference
export interface GanttWithTaskBoard {
    taskBoard?: { scrollToTask: (id: string | number) => void };
}

// Extend TaskBoard to include gantt reference
export interface TaskBoardWithGantt {
    gantt?: {
        editTask: (task: TaskModel) => void;
        scrollTaskIntoView: (task: TaskModel, options?: object) => void;
    };
}

// Shared status configuration used by Gantt, TaskBoard, and Grid
export const statusConfig: Record<string, TaskBoardColumnInfo> = {
    todo   : { text : 'Todo', color : 'blue' },
    wip    : { text : 'In progress', color : 'amber' },
    review : { text : 'Review', color : 'teal' },
    done   : { text : 'Finished', color : 'green' }
};

// Status items for combo editors
export const statusItems: [string, string][] = Object.entries(statusConfig).map(([id, { text }]) => [id, text]);

// Gantt configuration
export function getGanttConfig(project: ProjectModel): Partial<GanttConfig> {
    return {
        appendTo : 'gantt-container',
        project,

        startDate : '2026-01-09',
        endDate   : '2026-04-01',

        viewPreset        : 'weekAndDayLetter',
        resourceImagePath : '/images/transparent-users/',

        columns : [
            { type : 'name', width : 280 },
            { type : 'resourceassignment', width : 120, showAvatars : true },
            {
                text   : 'Status',
                field  : 'status',
                width  : 140,
                editor : {
                    type       : 'combo',
                    editable   : false,
                    autoExpand : true,
                    items      : statusItems
                },
                renderer({ value }: { value: string | null }) {
                    const status = value && statusConfig[value];
                    if (status) {
                        return {
                            className : {
                                'status-tag'                : true,
                                'b-colorize'                : true,
                                [`b-color-${status.color}`] : true
                            },
                            children : [{ text : status.text }]
                        };
                    }
                    return value || '';
                }
            }
        ],

        features : {
            taskEdit : {
                editorConfig : {
                    centered : true
                },
                items : {
                    generalTab : {
                        items : {
                            status : {
                                type   : 'combo',
                                label  : 'Status',
                                name   : 'status',
                                weight : 600, // Position right before duration
                                items  : statusItems
                            }
                        }
                    }
                }
            }
        },
        listeners : {
            selectionChange(this: GanttWithTaskBoard, { selected }: { selected: Model[] }) {
                if (selected.length) {
                    this.taskBoard?.scrollToTask(selected[0].id as string | number);
                }
            }
        }
    };
}

// TaskBoard configuration
export function getTaskBoardConfig(project: ProjectModel): Partial<TaskBoardConfig> {
    return {
        appendTo          : 'taskboard-container',
        project           : project as unknown as TaskBoardConfig['project'],
        resourceImagePath : '/images/transparent-users/',
        useDomTransition  : true,

        // Force sorting by weight, independent of how Gantt sorts the tasks
        taskSorterFn : true,

        columns : Object.entries(statusConfig).map(([id, { text, color }]) => ({ id, text, color })),

        columnField : 'status',

        features : {
            taskDrag   : true,
            columnDrag : false,
            taskEdit   : false // Disabled - using Gantt's editor via taskDblClick listener
        },

        headerItems : {
            text      : { field : 'name' },
            resources : {
                type : 'resourceAvatars'
            }
        },

        footerItems : {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            resourceAvatars : false as any
        },

        bodyItems : {
            startDate : {
                type     : 'template',
                template : ({ value }: { value: Date | null }) =>
                    value ? `<div>Start:</div>${DateHelper.format(value, 'YYYY-MM-DD')}` : ''
            },
            duration : {
                type     : 'template',
                template : ({
                    value,
                    taskRecord
                }: {
                    value: number | null;
                    taskRecord: Model & { durationUnit: string };
                }) =>
                    value
                        ? `<div>Duration:</div>${value} ${DateHelper.getLocalizedNameOfUnit(taskRecord.durationUnit as 'millisecond' | 'second' | 'minute' | 'hour' | 'day' | 'week' | 'month' | 'quarter' | 'year', value !== 1)}`
                        : ''
            },
            progress : { type : 'progress', max : 100, field : 'percentDone' }
        },

        // The assertion allows taskKeyDown, which fires but is missing from the TaskBoard types
        listeners : {
            // Open Gantt's task editor on double-click or Enter key
            taskDblClick(this: TaskBoardWithGantt, { taskRecord }: { taskRecord: Model }) {
                this.gantt?.editTask(taskRecord as unknown as TaskModel);
            },
            taskKeyDown(this: TaskBoardWithGantt, { taskRecord, event }: { taskRecord: Model, event: KeyboardEvent }) {
                if (event.key === 'Enter') {
                    this.gantt?.editTask(taskRecord as unknown as TaskModel);
                }
            },
            async selectionChange(this: TaskBoardWithGantt, { select }: { select: Model[] }) {
                if (select.length) {
                    this.gantt?.scrollTaskIntoView(select[0] as unknown as TaskModel, {
                        animate   : true,
                        highlight : true
                    });
                }
            }
        } as TaskBoardConfig['listeners']
    };
}

// Grid configuration
export function getGridConfig(project: ProjectModel): Partial<TreeGridConfig> {
    return {
        appendTo : 'grid-container',
        store    : project.taskStore,

        columns : [
            { type : 'tree', field : 'name', text : 'Task Name', flex : 1 },
            {
                field : 'status',
                text  : 'Status',
                width : 140,
                renderer({ value }: { value: string | null }) {
                    const status = value && statusConfig[value];
                    if (status) {
                        return {
                            className : {
                                'status-tag'                : true,
                                'b-colorize'                : true,
                                [`b-color-${status.color}`] : true
                            },
                            children : [{ text : status.text }]
                        };
                    }
                    return value || '';
                },
                editor : {
                    type     : 'combo',
                    editable : false,
                    items    : statusItems
                }
            },
            {
                field    : 'startDate',
                text     : 'Start',
                width    : 100,
                renderer : ({ value }: { value: Date | null }) =>
                    value ? DateHelper.format(value, 'MMM DD') : ''
            },
            { field : 'duration', text : 'Duration', width : 120 },
            {
                field    : 'percentDone',
                text     : 'Progress',
                width    : 120,
                renderer : ({ value }: { value: number | null }) => `${value || 0}%`
            }
        ],

        features : {
            stripe     : true,
            cellEdit   : true,
            // enable row reordering by dragging
            rowReorder : {
                showGrip : true
            }
        }
    };
}
