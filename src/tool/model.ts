export class EventType {
  static readonly START = "start";
  static readonly DATA = "data";
  static readonly ERROR = "error";
  static readonly DONE = "done";
}

export class Event {
  name: string;
  data: { [key: string]: any };

  constructor(name: string, data: { [key: string]: any }) {
    this.name = name;
    this.data = data;
  }
}
