import { MaterialReactTable } from "material-react-table";
import { MRT_Localization_ES } from "material-react-table/locales/es";

const TABLE_FONT = '"Poppins", "Arial", sans-serif';

export default function StyledDataTable({
  columns,
  data,
  enableTopToolbar = false,
  enableGlobalFilter = false,
  ...rest
}) {
  return (
    <MaterialReactTable
      columns={columns}
      data={data}
      enableColumnResizing={false}
      enablePagination
      enableBottomToolbar
      enableTopToolbar={enableTopToolbar}
      enableDensityToggle={false}
      enableFullScreenToggle={false}
      enableGlobalFilter={enableGlobalFilter}
      enableColumnFilters={false}
      enableHiding={false}
      layoutMode="grid"
      initialState={{
        pagination: { pageSize: 10, pageIndex: 0 },
        density: "comfortable",
      }}
      localization={MRT_Localization_ES}
      muiTablePaperProps={{
        sx: {
          width: "100%",
          maxWidth: "100%",
          boxShadow: "none",
          overflow: "hidden",
          fontFamily: TABLE_FONT,
          backgroundColor: "#ffffff",
        },
      }}
      muiTableProps={{
        sx: {
          width: "100%",
          minWidth: "100%",
          tableLayout: "auto",
          fontFamily: TABLE_FONT,
        },
      }}
      muiTableContainerProps={{
        sx: {
          maxHeight: "600px",
          width: "100%",
          overflowX: "auto",
          fontFamily: TABLE_FONT,
        },
      }}
      muiTableHeadCellProps={{
        sx: {
          backgroundColor: "#c8e9f7",
          fontWeight: 600,
          fontSize: "1rem",
          fontFamily: TABLE_FONT,
        },
      }}
      muiTableHeadProps={{ sx: { width: "100%", fontFamily: TABLE_FONT } }}
      muiTableBodyCellProps={{ sx: { fontFamily: TABLE_FONT } }}
      muiTableBodyProps={{ sx: { fontFamily: TABLE_FONT } }}
      muiTableBodyRowProps={{
        sx: {
          "&:nth-of-type(even)": { backgroundColor: "rgba(0, 0, 0, 0.02)" },
          "&:hover": { backgroundColor: "rgba(27, 117, 118, 0.08)" },
          transition: "background-color 0.2s ease",
          fontFamily: TABLE_FONT,
        },
      }}
      {...rest}
    />
  );
}
