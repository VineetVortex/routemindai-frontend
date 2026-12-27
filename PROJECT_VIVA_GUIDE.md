# RouteMindAI viva guide

## A short introduction

RouteMindAI helps a logistics manager inspect ports and transport routes, see gaps in the available information and study a hypothetical disruption. It is an Advanced Java project with a React interface and a separate Java servlet backend. The current decision support uses transparent rules. Machine learning and autonomous agents are future work.

## A three-minute demonstration

1. Open Overview and click the connection indicator. Explain how the backend reports its database connection and when the browser last loaded each resource.
2. Show the mapped-location count. Open the pending list and explain why an unmapped record still matters. Open a mapped port, inspect its connections and choose **View on map**.
3. Click a line and explain the direction arrow. Compare two routes. Call attention to missing time, distance and price estimates.
4. In Risk Intelligence, choose Mundra Port if it is still present, select **Port congestion**, enter severity 4, 24 hours of delay and ₹100,000 extra cost. Run the scenario. The arithmetic is 48 + 12 + 10 = 70, which is high.
5. Open the recommendations. With the original two rail records, a route to Jawaharlal Nehru Port may be suggested from the same source. Explain why an operator must still confirm onward transport. If the API data has changed, discuss the actual result shown.
6. Open Inventory and create a local item with stock equal to its reorder level. Show the low-stock label, edit the stock, then delete the demo item with confirmation.

## Architecture

```text
Browser
  React components → AppProvider → Axios GET /api/ports
                                    ↓
Development server                  Vite proxy
                                    ↓
Java application                    Tomcat → servlet → Java data access → JDBC
                                                                           ↓
Database                                                                PostgreSQL

Return path    PostgreSQL rows → Java objects → Gson JSON → Axios → React state → UI
```

This is the expected communication path for the supplied Java stack. The frontend consumes the public JSON contract. Exact servlet classes, table names, driver settings and SQL must be confirmed in the backend project.

## Practical questions and answers

### Project and Java

**1. What problem does RouteMindAI solve?**

It puts network records, map coverage and hypothetical transport disruptions in one workspace. A manager can identify connected hubs and evaluate which other gateways warrant investigation.

**2. Why did we choose React?**

A map, table, drawer and dashboard may use the same records. Components make the views reusable. State changes tell React when to redraw them.

**3. Why use Java Servlets?**

Servlets expose Java logic through HTTP. A servlet can handle a GET request, call Java data access code and return JSON. This directly exercises the Jakarta Servlet API used in the course.

**4. Why use Eclipse Enterprise IDE?**

It provides Java tools, Maven project support, debugging and Tomcat server integration in one development environment. It is separate from the browser application.

**5. Why is Tomcat needed?**

Tomcat runs the servlet application, manages servlet lifecycles and directs incoming requests to URL mappings. The project expects Tomcat 10.1 on port 8080.

**6. How do Java 21, Jakarta Servlet 6 and Maven fit together?**

Java 21 is the backend language and runtime target. Jakarta Servlet defines the web APIs. Maven manages dependencies and packages the Java application for its container.

**7. What is JDBC?**

Java Database Connectivity is the API Java uses to open database connections, execute SQL statements and read results. A PostgreSQL JDBC driver implements the protocol needed for PostgreSQL.

**8. How does PostgreSQL communicate with Java?**

The Java side connects through its JDBC driver using server-side configuration. PostgreSQL receives SQL and returns results. Java reads rows from a ResultSet and maps the fields into objects.

**9. Why keep database credentials on the server?**

Users can inspect files delivered to their browser. Java controls database access and holds the connection configuration. Frontend environment variables are public in the built application.

**10. What is a REST API?**

It is a resource-oriented interface over HTTP. In this project, GET requests retrieve representations of resources such as ports and routes using predictable URLs.

**11. What is JSON?**

JSON is a text format with objects, arrays, numbers, strings, booleans and null. The ports endpoint returns an array. Each port is an object with fields such as portCode and latitude.

**12. Why use Gson?**

Gson converts Java values and objects into JSON. This allows a Java service to return structures that the React client can read without knowing Java class definitions.

**13. How does a SQL JOIN help the routes page?**

Each route references a source and a destination. A typical query joins the ports table twice using different aliases. Both names, codes and coordinate pairs can then travel in one response. This illustrative query uses example identifiers.

```sql
SELECT r.route_id, src.port_name AS source_port,
       dst.port_name AS destination_port
FROM routes r
JOIN ports src ON src.port_id = r.source_port_id
JOIN ports dst ON dst.port_id = r.destination_port_id
```

**14. What is the difference between an inner and a left join here?**

An inner join requires matching records on both sides. A left join can preserve a route whose referenced port is missing. Missing coordinate fields on an existing port do not by themselves remove a matching row.

**15. What is MVC?**

Model–View–Controller separates data and domain logic, presentation, and request handling. The model represents domain state, the view displays information and the controller coordinates requests.

**16. Which parts of this project resemble MVC?**

The servlet layer acts as a controller, and backend domain objects and data access represent the model side. React supplies the view and also manages client interaction state. It is a separate client consuming JSON, so the architecture is only loosely mapped to traditional server-rendered MVC.

### Browser and data flow

**17. What is Vite?**

It provides the development server, quick module updates while coding and the production build. Its configuration also registers the React and Tailwind plugins.

**18. What is a development proxy?**

It forwards requests to another service. Here the browser calls `/api/routes` on port 5173. Vite forwards the request to `http://localhost:8080/routemindai-backend/api/routes`.

**19. What is CORS?**

Cross-Origin Resource Sharing is a browser mechanism using HTTP headers to decide whether a page can read a response from another origin. Different ports create different origins. The Vite proxy gives the browser a same-origin URL during development.

**20. What is Axios?**

Axios is the HTTP client. In `src/services/api.js`, one instance defines the API prefix, JSON Accept header and ten-second timeout. Every request uses the same configuration.

**21. How does React fetch database records?**

The provider calls `readResource` for health, ports and routes. Axios sends GET requests to Java. The browser receives JSON produced by the backend and updates state. SQL execution happens on the Java side.

**22. How does useEffect work?**

An effect synchronizes a component with an external system after rendering. Dependencies control when it runs again. React calls its cleanup before replacing the effect or unmounting the component.

**23. Where is cleanup important here?**

The provider clears its startup timer and cancels in-flight requests. The map disconnects its ResizeObserver. The layout removes its keyboard listener. These steps prevent stale updates and duplicate handlers.

**24. Why use Context?**

The same health, port and route records are used on many pages. `AppProvider` owns this state. `useApp` lets components read it without passing the data through every intermediate component.

**25. Why use an AbortController?**

A late response could overwrite a newer refresh. Starting another batch aborts the old signal, and state updates check that the signal is still active.

**26. What happens if only the ports endpoint fails?**

The provider records that error independently. Available route and health data can still be shown. Port-dependent counts are unavailable. Retry starts another refresh.

**27. What does the last refresh time mean?**

The dashboard shows the last time the browser successfully completed all three requests in this session. It does not establish when the records changed in PostgreSQL.

**28. How do navigation and browser refresh work?**

BrowserRouter maps paths to components. Query parameters can open specific ports or routes. In production the web server must serve the SPA entry point for client routes so that a reload can reconstruct the page.

**29. How are errors handled?**

HTTP and response-shape errors go into resource state with a retry option. An error boundary provides recovery if rendering fails. Form and browser-storage errors have their own messages.

### Geography and analytics

**30. How does the interactive map work?**

React Leaflet connects React components to Leaflet. The tile layer supplies a geographic background. Port markers use coordinate pairs from Java. A route polyline joins the source and destination positions.

**31. Why are some hubs missing from the map?**

`hasPoint` requires finite numeric latitude and longitude in the allowed ranges. Missing coordinates have no reliable geographic meaning. The port directory keeps the record and shows “Location pending”.

**32. Why avoid converting a null coordinate with Number()?**

JavaScript converts null to zero. That could move a terminal to a false location. A genuine numeric zero, however, is valid on the equator or prime meridian.

**33. Are the lines railway tracks?**

No. Each polyline is a schematic connection between endpoints. The arrow shows direction. Accurate tracks would require a verified sequence of geographic points. Vehicle tracking would require position updates with timestamps.

**34. How does the map adapt to screen size?**

A ResizeObserver tells Leaflet to recalculate its container size. The fit operation considers visible point and line coordinates together and adds space for markers and labels.

**35. How are the dashboard totals calculated?**

The port array length gives total hubs. Filtering by valid coordinates gives mapped hubs. Filtering by the active flag gives active routes. A Set counts distinct nonempty transport modes.

**36. How does the application count connected routes?**

`connected` selects a route when the official port code matches either endpoint. An incident route is counted once for that port. Different ports can both count the same route.

**37. How are charts generated?**

`distribution` groups records by a chosen value and counts each group. Recharts receives those counts. The analytics page also calculates routes per port. Historical charts would need dated measurements.

**38. Why does route comparison distinguish unknown and zero?**

An unknown cost cannot be interpreted as free transport. Formatting preserves real zero values and gives missing values an explicit label. Indian currency uses Intl.NumberFormat with en-IN and INR.

**39. What does the active flag prove?**

It proves only how the route is recorded. Carrier capacity, operating schedules and current disruption status need independent verification.

### Demo records and decision support

**40. Which data is real and which is simulated?**

Health, ports and routes come from the Java endpoints. Charts summarize those responses. Shipments and inventory are local examples entered by the user. Simulations describe hypothetical conditions supplied by the user.

**41. Why use localStorage for the demos?**

There are no shipment or inventory endpoints yet. The local repository preserves demo records across reloads in one browser. Its list, save and remove methods can later call Java CRUD services.

**42. What shipment validation is implemented?**

The form requires a product, different ports, a matching active route, positive quantity and weight, priority, status and dates. Delivery cannot precede dispatch. A local ID is generated on creation.

**43. How is low inventory detected?**

A row is low when available stock is less than or equal to its reorder level. The form rejects negative quantities and prices. A SKU cannot be duplicated within the same warehouse.

**44. How is risk scored?**

`scoreRisk` adds twelve points per severity level, half a point per delay hour capped at 25, and one point per ₹10,000 additional cost capped at 15. It rounds the sum. These are classroom assumptions. The score expresses assumed impact. Estimating probability would require separate evidence.

**45. What are the risk bands?**

Green indicates low from 0 through 24. Amber indicates moderate from 25 through 49. Orange indicates high from 50 through 74. Red indicates critical from 75 through 100.

**46. How does a port disruption differ from a route disruption?**

A port scenario affects every route using that port as a source or destination. A route scenario affects a single selected connection. The scenario is kept in memory until reset or reload.

**47. How are alternative gateways selected?**

`recommendations` considers each affected route. It excludes affected IDs and inactive records, requires the same origin and requires a different destination from both the original gateway and origin. No matching candidate produces an explicit message.

**48. Why is a suggested gateway insufficient to complete delivery?**

The consignee still expects the shipment at its intended destination. The manager must verify onward connections, capacity, schedules, customs requirements and complete cost before accepting a diversion.

**49. Is the recommendation engine running AI agents?**

No. It uses deterministic rules over actual network records and a user scenario. The service boundary can later connect weather, congestion, route, cost, inventory and risk agents through an orchestrator.

**50. How can you verify the implementation?**

Run the build and logic tests described in the README. Check the three proxy URLs, compare the counts with the JSON, inspect a popup, try empty filters, test validation and run the example scenario. For failure testing, intercept requests in an isolated browser session so the backend and database stay unchanged.
