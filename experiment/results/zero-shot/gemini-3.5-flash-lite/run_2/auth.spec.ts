import { User } from "../../../src/models/user";

describe("Authentication", () => {
  let user: User;

  beforeEach(() => {
    cy.task("db:seed");
    cy.database("find", "users").then((u: User) => {
      user = u;
    });
  });

  it("should allow a user to sign up, complete onboarding, and sign out", () => {
    const newUser = {
      firstName: "Test",
      lastName: "User",
      username: "testuser",
      password: "s3cr3tPassword",
    };

    cy.visit("/signup");
    cy.getBySel("signup-title").should("be.visible");

    cy.getBySel("signup-first-name").type(newUser.firstName);
    cy.getBySel("signup-last-name").type(newUser.lastName);
    cy.getBySel("signup-username").type(newUser.username);
    cy.getBySel("signup-password").type(newUser.password);
    cy.getBySel("signup-confirmPassword").type(newUser.password);
    cy.getBySel("signup-submit").click();

    // After sign up, user is redirected to sign in
    cy.url().should("include", "/signin");

    // Sign in with the newly created account
    cy.getBySel("signin-username").type(newUser.username);
    cy.getBySel("signin-password").type(newUser.password);
    cy.getBySel("signin-submit").click();

    // Onboarding modal should appear for a new user without bank accounts
    cy.getBySel("user-onboarding-dialog").should("be.visible");
    cy.getBySel("user-onboarding-dialog-title").should(
      "contain",
      "Get Started with Real World App"
    );
    cy.getBySel("user-onboarding-next").click();

    // Step 2: Create Bank Account
    cy.getBySel("user-onboarding-dialog-title").should(
      "contain",
      "Create Bank Account"
    );
    cy.getBySel("bankaccount-bankName-input").type("Test Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("987654321");
    cy.getBySel("bankaccount-submit").click();

    // Step 3: Finished
    cy.getBySel("user-onboarding-dialog-title").should("contain", "Finished");
    cy.getBySel("user-onboarding-next").click();

    // Verify main app view is loaded
    cy.getBySel("transaction-list").should("be.visible");

    // Sign out via UI or navigation
    cy.getBySel("sidenav-signout").click();
    cy.url().should("include", "/signin");
  });

  it("should allow an existing user to sign in and sign out", () => {
    cy.visit("/signin");

    cy.getBySel("signin-username").type(user.username);
    cy.getBySel("signin-password").type("s3cr3t"); // Default seed password
    cy.getBySel("signin-submit").click();

    // Verify successful login redirects to home/transactions view
    cy.url().should("eq", `${Cypress.config().baseUrl}/`);
    cy.getBySel("transaction-list").should("be.visible");
    cy.getBySel("sidenav-username").should("contain", user.username);

    // Sign out
    cy.getBySel("sidenav-signout").click();
    cy.url().should("include", "/signin");
  });

  it("should display validation errors on sign in form for invalid inputs", () => {
    cy.visit("/signin");

    cy.getBySel("signin-submit").should("be.disabled");

    cy.getBySel("signin-username").type("invaliduser").blur();
    cy.getBySel("signin-password").type("123").blur();

    cy.getBySel("signin-password").parent().should("contain", "Password must contain at least 4 characters");
    cy.getBySel("signin-submit").should("be.disabled");
  });

  it("should display an error message for invalid credentials on sign in", () => {
    cy.visit("/signin");

    cy.getBySel("signin-username").type(user.username);
    cy.getBySel("signin-password").type("wrongpassword");
    cy.getBySel("signin-submit").click();

    cy.getBySel("signin-error").should("be.visible").and("contain", "Incorrect username or password.");
  });

  it("should display validation errors on sign up form for mismatched passwords and missing fields", () => {
    cy.visit("/signup");

    cy.getBySel("signup-submit").should("be.disabled");

    cy.getBySel("signup-first-name").type("John").blur();
    cy.getBySel("signup-last-name").type("Doe").blur();
    cy.getBySel("signup-username").type("johndoe").blur();
    cy.getBySel("signup-password").type("password123").blur();
    cy.getBySel("signup-confirmPassword").type("password999").blur();

    cy.getBySel("signup-confirmPassword").parent().should("contain", "Password does not match");
    cy.getBySel("signup-submit").should("be.disabled");
  });
});
