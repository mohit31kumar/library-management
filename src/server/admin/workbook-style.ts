import ExcelJS from "exceljs";
import { spreadsheetSafe } from "./validation";

export const workbookColors = {navy:"FF1A324F",pale:"FFF1F5F9",white:"FFFFFFFF",text:"FF203650",blue:"FF2563EB"};
export function workbookText(value:unknown):string {
  return String(spreadsheetSafe(value));
}
/** Excel calendar dates are stored as serial values; older MySQL dates stay ISO text. */
export function workbookDate(value:unknown): ExcelJS.CellValue {
  if(typeof value!=="string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))return value==null?null:workbookText(value);
  const date=new Date(value+"T00:00:00Z");
  return value >= "1900-01-01" && Number.isFinite(date.valueOf()) && date.toISOString().slice(0,10)===value ? date : workbookText(value);
}
export function workbookTime(value:unknown): ExcelJS.CellValue {
  if(typeof value!=="string" || !/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(value))return value==null?null:workbookText(value);
  const [h,m,s]=value.split(":").map(Number);
  return (h*3600+m*60+s)/86400;
}
export function styleSheet(sheet:ExcelJS.Worksheet, headerRow=1, dataEnd=sheet.rowCount) {
  const count=sheet.getRow(headerRow).cellCount;
  sheet.views=[{state:"frozen",ySplit:headerRow}];
  sheet.getRow(headerRow).height=24;
  sheet.getRow(headerRow).eachCell(cell=>{
    cell.font={name:"Calibri",bold:true,color:{argb:workbookColors.white},size:11};
    cell.fill={type:"pattern",pattern:"solid",fgColor:{argb:workbookColors.navy}};
    cell.alignment={vertical:"middle",wrapText:true};
  });
  for(let row=headerRow+1;row<=dataEnd;row++){
    sheet.getRow(row).height=20;
    for(let col=1;col<=count;col++){
      const cell=sheet.getCell(row,col);
      cell.font={name:"Calibri",size:11,color:{argb:workbookColors.text}};
      cell.alignment={vertical:"middle",wrapText:true};
      if((row-headerRow)%2===0)cell.fill={type:"pattern",pattern:"solid",fgColor:{argb:workbookColors.pale}};
    }
  }
  for(let col=1;col<=count;col++){
    let width=String(sheet.getCell(headerRow,col).value??"").length+4;
    for(let row=headerRow+1;row<=dataEnd;row++){
      const value=sheet.getCell(row,col).value;
      const length=value instanceof Date?16:typeof value==="number"?String(value).length+4:String(value??"").length+3;
      width=Math.max(width,length);
    }
    sheet.getColumn(col).width=Math.min(64,Math.max(14,width));
  }
  // Let spreadsheet software auto-size wrapped body rows rather than clip long cells.
  for(let row=headerRow+1;row<=dataEnd;row++){
    let lines=1;
    for(let col=1;col<=count;col++){
      const v=sheet.getCell(row,col).value;
      if(typeof v==="string")lines=Math.max(lines,Math.ceil(v.length/Math.max(1,(sheet.getColumn(col).width??14)-2)));
    }
    sheet.getRow(row).height=Math.max(20,lines*15);
  }
  sheet.autoFilter={from:{row:headerRow,column:1},to:{row:Math.max(headerRow,dataEnd),column:count}};
}
