CREATE TABLE IF NOT EXISTS topics (
    topic_id INT AUTO_INCREMENT PRIMARY KEY,
    topic_code VARCHAR(100) UNIQUE NOT NULL,
    title VARCHAR(200) NOT NULL,
    summary TEXT,
    display_order INT NOT NULL,
    video_url TEXT
);

CREATE TABLE IF NOT EXISTS lessons (
    lesson_id INT AUTO_INCREMENT PRIMARY KEY,
    topic_id INT NOT NULL,
    lesson_title VARCHAR(200) NOT NULL,
    introduction TEXT,
    source_name VARCHAR(100),
    source_url TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE (topic_id),
    FOREIGN KEY (topic_id) REFERENCES topics(topic_id)
);

CREATE TABLE IF NOT EXISTS lesson_blocks (
    block_id INT AUTO_INCREMENT PRIMARY KEY,
    lesson_id INT NOT NULL,
    block_type ENUM('heading', 'paragraph', 'list', 'code', 'tip') NOT NULL,
    block_content LONGTEXT,
    code_label VARCHAR(150),
    block_order INT NOT NULL,
    FOREIGN KEY (lesson_id) REFERENCES lessons(lesson_id) ON DELETE CASCADE,
    UNIQUE (lesson_id, block_order)
);

INSERT INTO topics (topic_code, title, summary, display_order, video_url)
VALUES
('classes-objects', 'Classes & Objects', 'Blueprints (classes) and the things built from them (objects).', 1, ''),
('constructors', 'Constructors', 'How objects get their starting values when they are created.', 2, ''),
('encapsulation', 'Encapsulation', 'Hiding data behind private fields and public methods.', 3, ''),
('methods', 'Methods & Overloading', 'Defining behavior and reusing a method name with different parameters.', 4, ''),
('inheritance', 'Inheritance', 'Building new classes on top of existing ones with extends.', 5, ''),
('polymorphism', 'Polymorphism', 'One parent type, many child behaviors, chosen at runtime.', 6, ''),
('abstraction', 'Abstract Classes & Interfaces', 'Defining what a type must do without saying exactly how.', 7, ''),
('exceptions', 'Exceptions', 'Signalling and handling errors with try, catch and throw.', 8, ''),
('collections', 'Collections', 'Storing groups of objects with List, Set and Map.', 9, '');



INSERT INTO lessons (topic_id, lesson_title, introduction, source_name, source_url)
SELECT topic_id, 'Classes & Objects', 'A <strong>class</strong> is a blueprint. It describes what data something has (fields) and what it can do (methods). An <strong>object</strong> is one actual thing built from that blueprint.', 'Project data.js', NULL
FROM topics WHERE topic_code = 'classes-objects'
ON DUPLICATE KEY UPDATE lesson_title=VALUES(lesson_title), introduction=VALUES(introduction), source_name=VALUES(source_name), source_url=VALUES(source_url);

INSERT INTO lessons (topic_id, lesson_title, introduction, source_name, source_url)
SELECT topic_id, 'Constructors', 'A <strong>constructor</strong> runs automatically when you create an object with <code>new</code>. Its job is to put the object in a valid starting state.', 'Project data.js', NULL
FROM topics WHERE topic_code = 'constructors'
ON DUPLICATE KEY UPDATE lesson_title=VALUES(lesson_title), introduction=VALUES(introduction), source_name=VALUES(source_name), source_url=VALUES(source_url);

INSERT INTO lessons (topic_id, lesson_title, introduction, source_name, source_url)
SELECT topic_id, 'Encapsulation', '<strong>Encapsulation</strong> means keeping an object''s data private and exposing only the operations that make sense. Outside code talks to the object through its public methods.', 'Project data.js', NULL
FROM topics WHERE topic_code = 'encapsulation'
ON DUPLICATE KEY UPDATE lesson_title=VALUES(lesson_title), introduction=VALUES(introduction), source_name=VALUES(source_name), source_url=VALUES(source_url);

INSERT INTO lessons (topic_id, lesson_title, introduction, source_name, source_url)
SELECT topic_id, 'Methods & Overloading', 'A <strong>method</strong> is a named block of code that performs a task. It can take <strong>parameters</strong> and can <strong>return</strong> a value. <strong>Overloading</strong> means several methods share a name but take different parameters.', 'Project data.js', NULL
FROM topics WHERE topic_code = 'methods'
ON DUPLICATE KEY UPDATE lesson_title=VALUES(lesson_title), introduction=VALUES(introduction), source_name=VALUES(source_name), source_url=VALUES(source_url);

INSERT INTO lessons (topic_id, lesson_title, introduction, source_name, source_url)
SELECT topic_id, 'Inheritance', '<strong>Inheritance</strong> lets a new class (the <strong>subclass</strong>) reuse and extend an existing class (the <strong>superclass</strong>). It models an "is-a" relationship: a Dog <em>is an</em> Animal.', 'Project data.js', NULL
FROM topics WHERE topic_code = 'inheritance'
ON DUPLICATE KEY UPDATE lesson_title=VALUES(lesson_title), introduction=VALUES(introduction), source_name=VALUES(source_name), source_url=VALUES(source_url);

INSERT INTO lessons (topic_id, lesson_title, introduction, source_name, source_url)
SELECT topic_id, 'Polymorphism', '<strong>Polymorphism</strong> lets one variable of a parent type refer to objects of different child types. When you call an overridden method, the object''s real class decides which version runs.', 'Project data.js', NULL
FROM topics WHERE topic_code = 'polymorphism'
ON DUPLICATE KEY UPDATE lesson_title=VALUES(lesson_title), introduction=VALUES(introduction), source_name=VALUES(source_name), source_url=VALUES(source_url);

INSERT INTO lessons (topic_id, lesson_title, introduction, source_name, source_url)
SELECT topic_id, 'Abstract Classes & Interfaces', '<strong>Abstraction</strong> means describing what something does without fixing how. Java gives you two tools: <strong>abstract classes</strong> and <strong>interfaces</strong>.', 'Project data.js', NULL
FROM topics WHERE topic_code = 'abstraction'
ON DUPLICATE KEY UPDATE lesson_title=VALUES(lesson_title), introduction=VALUES(introduction), source_name=VALUES(source_name), source_url=VALUES(source_url);

INSERT INTO lessons (topic_id, lesson_title, introduction, source_name, source_url)
SELECT topic_id, 'Exceptions', 'An <strong>exception</strong> is an object that signals something went wrong while the program was running. You can <strong>catch</strong> it and recover, or let it pass to the caller.', 'Project data.js', NULL
FROM topics WHERE topic_code = 'exceptions'
ON DUPLICATE KEY UPDATE lesson_title=VALUES(lesson_title), introduction=VALUES(introduction), source_name=VALUES(source_name), source_url=VALUES(source_url);

INSERT INTO lessons (topic_id, lesson_title, introduction, source_name, source_url)
SELECT topic_id, 'Collections', 'The <strong>Collections Framework</strong> provides ready-made data structures for groups of objects. Choosing the right one depends on whether you need order, uniqueness or lookup by key.', 'Project data.js', NULL
FROM topics WHERE topic_code = 'collections'
ON DUPLICATE KEY UPDATE lesson_title=VALUES(lesson_title), introduction=VALUES(introduction), source_name=VALUES(source_name), source_url=VALUES(source_url);


INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'paragraph', 'A <strong>class</strong> is a blueprint. It describes what data something has (fields) and what it can do (methods). An <strong>object</strong> is one actual thing built from that blueprint.', NULL, 1
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'classes-objects');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'heading', 'Key ideas', NULL, 2
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'classes-objects');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'list', '["A class is written once; you can create many objects from it.", "Each object has its own copy of the fields.", "Objects are created with the <code>new</code> keyword.", "Use dot notation to reach fields and methods: <code>dog.bark()</code>."]', NULL, 3
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'classes-objects');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'code', 'public class Dog {
    String name;          // field
    int age;

    void bark() {          // method
        System.out.println(name + " says woof");
    }
}

Dog rex = new Dog();      // object
rex.name = "Rex";
rex.bark();               // Rex says woof', 'Dog.java', 4
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'classes-objects');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'tip', 'Think of a class as a cookie cutter and objects as the cookies. Changing one cookie does not change the others.', NULL, 5
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'classes-objects');

INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'paragraph', 'A <strong>constructor</strong> runs automatically when you create an object with <code>new</code>. Its job is to put the object in a valid starting state.', NULL, 1
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'constructors');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'heading', 'Key ideas', NULL, 2
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'constructors');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'list', '["A constructor has the same name as the class and no return type.", "If you write no constructor, Java gives you an empty default one.", "<code>this.field = param</code> copies a parameter into the object''s field.", "You can overload constructors to allow different ways of creating objects."]', NULL, 3
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'constructors');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'code', 'public class Point {
    private int x;
    private int y;

    public Point() {              // no-arg constructor
        this(0, 0);
    }

    public Point(int x, int y) {  // overloaded constructor
        this.x = x;
        this.y = y;
    }
}

Point origin = new Point();
Point p = new Point(3, 4);', 'Point.java', 4
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'constructors');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'tip', 'Common mistake: writing <code>public void Point()</code>. Adding a return type turns it into an ordinary method, not a constructor.', NULL, 5
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'constructors');

INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'paragraph', '<strong>Encapsulation</strong> means keeping an object''s data private and exposing only the operations that make sense. Outside code talks to the object through its public methods.', NULL, 1
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'encapsulation');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'heading', 'Key ideas', NULL, 2
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'encapsulation');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'list', '["Mark fields <code>private</code> so only the class can touch them.", "Provide <code>getX()</code> methods to read and <code>setX()</code> methods to change values.", "Setters can validate input and protect the object''s rules.", "The internal design can change without breaking code that uses the class."]', NULL, 3
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'encapsulation');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'code', 'public class BankAccount {
    private double balance;

    public double getBalance() {
        return balance;
    }

    public void deposit(double amount) {
        if (amount <= 0) {
            throw new IllegalArgumentException("Deposit must be positive");
        }
        balance += amount;
    }
}', 'BankAccount.java', 4
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'encapsulation');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'tip', 'Not every field needs a setter. A balance should change only through deposit and withdraw, not be set to any number.', NULL, 5
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'encapsulation');

INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'paragraph', 'A <strong>method</strong> is a named block of code that performs a task. It can take <strong>parameters</strong> and can <strong>return</strong> a value. <strong>Overloading</strong> means several methods share a name but take different parameters.', NULL, 1
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'methods');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'heading', 'Key ideas', NULL, 2
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'methods');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'list', '["Signature = method name + parameter types.", "<code>void</code> means the method returns nothing.", "Overloads must differ in number, type or order of parameters.", "Changing only the return type is <em>not</em> a valid overload."]', NULL, 3
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'methods');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'code', 'public class Calculator {
    int add(int a, int b) {
        return a + b;
    }

    int add(int a, int b, int c) {     // overload: 3 params
        return a + b + c;
    }

    double add(double a, double b) {   // overload: different types
        return a + b;
    }
}', 'Calculator.java', 4
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'methods');

INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'paragraph', '<strong>Inheritance</strong> lets a new class (the <strong>subclass</strong>) reuse and extend an existing class (the <strong>superclass</strong>). It models an "is-a" relationship: a Dog <em>is an</em> Animal.', NULL, 1
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'inheritance');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'heading', 'Key ideas', NULL, 2
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'inheritance');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'list', '["Use <code>extends</code> to inherit from a class.", "The subclass gets the parent''s public and protected members.", "<code>super(...)</code> calls the parent constructor and must come first.", "A class can extend only one class."]', NULL, 3
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'inheritance');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'code', 'public class Animal {
    protected String name;

    public Animal(String name) {
        this.name = name;
    }

    public void eat() {
        System.out.println(name + " is eating");
    }
}

public class Dog extends Animal {
    public Dog(String name) {
        super(name);          // call Animal''s constructor
    }

    public void fetch() {
        System.out.println(name + " fetches the ball");
    }
}

Dog d = new Dog("Rex");
d.eat();    // inherited
d.fetch();  // Dog''s own', 'Animal.java', 4
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'inheritance');

INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'paragraph', '<strong>Polymorphism</strong> lets one variable of a parent type refer to objects of different child types. When you call an overridden method, the object''s real class decides which version runs.', NULL, 1
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'polymorphism');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'heading', 'Key ideas', NULL, 2
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'polymorphism');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'list', '["<strong>Overriding</strong>: a subclass redefines a parent method with the same signature.", "Use <code>@Override</code> so the compiler checks your work.", "A parent-type reference can hold any child object.", "The method is chosen at runtime (dynamic dispatch)."]', NULL, 3
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'polymorphism');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'code', 'class Shape {
    double area() { return 0; }
}

class Circle extends Shape {
    double r;
    Circle(double r) { this.r = r; }
    @Override
    double area() { return Math.PI * r * r; }
}

class Square extends Shape {
    double side;
    Square(double side) { this.side = side; }
    @Override
    double area() { return side * side; }
}

Shape[] shapes = { new Circle(1), new Square(2) };
for (Shape s : shapes) {
    System.out.println(s.area());   // each uses its own area()
}', 'Shapes.java', 4
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'polymorphism');

INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'paragraph', '<strong>Abstraction</strong> means describing what something does without fixing how. Java gives you two tools: <strong>abstract classes</strong> and <strong>interfaces</strong>.', NULL, 1
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'abstraction');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'heading', 'Key ideas', NULL, 2
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'abstraction');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'list', '["An abstract class cannot be instantiated and may have abstract methods (no body).", "An interface lists methods a class promises to provide.", "A class <code>extends</code> one class but can <code>implements</code> many interfaces.", "Use an abstract class for related types sharing state; use an interface for a shared capability."]', NULL, 3
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'abstraction');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'code', 'abstract class Employee {
    protected String name;
    Employee(String name) { this.name = name; }
    abstract double pay();          // subclasses must define
}

interface Printable {
    void print();
}

class Manager extends Employee implements Printable {
    Manager(String name) { super(name); }
    double pay() { return 5000; }
    public void print() {
        System.out.println(name + ": " + pay());
    }
}', 'Employee.java', 4
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'abstraction');

INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'paragraph', 'An <strong>exception</strong> is an object that signals something went wrong while the program was running. You can <strong>catch</strong> it and recover, or let it pass to the caller.', NULL, 1
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'exceptions');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'heading', 'Key ideas', NULL, 2
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'exceptions');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'list', '["<code>try</code> holds code that might fail; <code>catch</code> handles specific exceptions.", "<code>finally</code> always runs and is used for cleanup.", "<code>throw</code> raises an exception; <code>throws</code> declares one in a method signature.", "Checked exceptions must be caught or declared; unchecked ones (RuntimeException) need not be."]', NULL, 3
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'exceptions');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'code', 'public static int parseAge(String text) {
    try {
        int age = Integer.parseInt(text);
        if (age < 0) {
            throw new IllegalArgumentException("Age can''t be negative");
        }
        return age;
    } catch (NumberFormatException e) {
        System.out.println("Not a number: " + text);
        return -1;
    } finally {
        System.out.println("parseAge finished");
    }
}', 'Ages.java', 4
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'exceptions');

INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'paragraph', 'The <strong>Collections Framework</strong> provides ready-made data structures for groups of objects. Choosing the right one depends on whether you need order, uniqueness or lookup by key.', NULL, 1
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'collections');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'heading', 'Key ideas', NULL, 2
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'collections');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'list', '["<code>List</code> (ArrayList): ordered, allows duplicates, access by index.", "<code>Set</code> (HashSet): no duplicates.", "<code>Map</code> (HashMap): key → value lookup.", "Declare with the interface type: <code>List&lt;String&gt; names = new ArrayList&lt;&gt;();</code>"]', NULL, 3
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'collections');
INSERT INTO lesson_blocks (lesson_id, block_type, block_content, code_label, block_order)
SELECT lesson_id, 'code', 'List<String> names = new ArrayList<>();
names.add("Ana");
names.add("Ben");

Set<String> tags = new HashSet<>();
tags.add("java");
tags.add("java");           // ignored, already present

Map<String, Integer> grades = new HashMap<>();
grades.put("Ana", 92);
System.out.println(grades.get("Ana"));   // 92

for (String n : names) {
    System.out.println(n);
}', 'Collections.java', 4
FROM lessons WHERE topic_id = (SELECT topic_id FROM topics WHERE topic_code = 'collections');
