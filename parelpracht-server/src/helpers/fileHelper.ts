import * as fs from 'fs';
import { Readable } from 'stream';
import mime from 'mime';
import BaseFile from '../entity/file/BaseFile';
import { Controller } from 'tsoa';

export const appRoot = process.cwd();
export const workDirLoc = 'tmp/';
export const generateDirLoc = 'data/generated/';
export const uploadDirLoc = 'data/uploads/';
export const templateDirLoc = 'templates/';
export const uploadCompanyLogoDirLoc = 'data/logos';
export const uploadUserAvatarDirLoc = 'data/logos';
export const uploadUserBackgroundDirLoc = 'data/backgrounds';

export default class FileHelper {
  /**
   * Add the file to the response object, given the controller that handles the request
   * @param controller Controller that handles the request
   * @param file File to add to the response
   */
  public static putFileInResponse(controller: Controller, file: BaseFile): Readable {
    const stat = fs.statSync(file.location);

    controller.setStatus(200);
    controller.setHeader('Content-Type', mime.getType(file.location)!);
    controller.setHeader('Content-Length', stat.size.toString());
    controller.setHeader('Content-Disposition', FileHelper.attachmentHeader(file.downloadName));

    return fs.createReadStream(file.location);
  }

  /**
   * Build a Content-Disposition header value for the given filename, encoded according to RFC 6266
   * @param fileName Name the downloaded file should get
   */
  private static attachmentHeader(fileName: string): string {
    const asciiName = fileName.replace(/[^\x20-\x7e]|["\\]/g, '_');
    const encodedName = encodeURIComponent(fileName).replace(
      /['()*]/g,
      (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
    );
    return `attachment; filename="${asciiName}"; filename*=UTF-8''${encodedName}`;
  }

  /**
   * Get the extension of a file, given its (absolute) location or filename
   * @param location
   */
  public static fileLocationToExtension(location: string): string {
    const parts = location.split('.');
    return `${parts[parts.length - 1]}`;
  }

  /**
   * Remove the file attached to a file object
   * @param file File to remove
   */
  public static removeFile(file: BaseFile) {
    try {
      fs.unlinkSync(file.location);
    } catch {
      console.warn(`File ${file.name} at ${file.location} does not exist, so could not be removed`);
    }
  }

  /**
   * Remove a file, given the absolute location
   * @param location Absolute location of the file
   */
  public static removeFileAtLoc(location: string) {
    try {
      fs.unlinkSync(location);
    } catch {
      console.warn(`File ${location} does not exist, so could not be removed`);
    }
  }
}
