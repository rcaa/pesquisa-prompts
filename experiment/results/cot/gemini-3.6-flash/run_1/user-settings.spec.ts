describe("User Settings", () => {
  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("PATCH", "/users/*").as("updateUser");
    cy.route("GET", "/checkAuth").as("getUserProfile");

    cy.database("find", "users", { username: "Katharina_Bernier" }).then((user: any) => {
      cy.loginByApi(user.username);
    });

    cy.visit("/user/settings");
  });

  it("should render the user settings form with initial user profile data", () => {
    cy.database("find", "users", { username: "Katharina_Bernier" }).then((user: any) => {
      cy.getBySel("user-settings-form").should("be.visible");
      cy.getBySel("user-settings-firstName-input").should("have.value", user.firstName);
      cy.getBySel("user-settings-lastName-input").should("have.value", user.lastName);
      cy.getBySel("user-settings-email-input").should("have.value", user.email);
      cy.getBySel("user-settings-phoneNumber-input").should("have.value", user.phoneNumber);
    });
  });

  it("should display validation error when first name is empty", () => {
    cy.getBySel("user-settings-firstName-input").clear().blur();
    cy.get("#user-settings-firstName-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a first name");
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("should display validation error when last name is empty", () => {
    cy.getBySel("user-settings-lastName-input").clear().blur();
    cy.get("#user-settings-lastName-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a last name");
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("should display validation error when email is empty", () => {
    cy.getBySel("user-settings-email-input").clear().blur();
    cy.get("#user-settings-email-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter an email address");
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("should display validation error when email format is invalid", () => {
    cy.getBySel("user-settings-email-input").clear().type("invalid-email").blur();
    cy.get("#user-settings-email-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain a valid email address");
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("should display validation error when phone number is empty", () => {
    cy.getBySel("user-settings-phoneNumber-input").clear().blur();
    cy.get("#user-settings-phoneNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a phone number");
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("should display validation error when phone number format is invalid", () => {
    cy.getBySel("user-settings-phoneNumber-input").clear().type("abc-123").blur();
    cy.get("#user-settings-phoneNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Phone number is not valid");
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("should successfully update user profile information", () => {
    const updatedValues = {
      firstName: "UpdatedFirst",
      lastName: "UpdatedLast",
      email: "updated.email@example.com",
      phoneNumber: "615-555-0199",
    };

    cy.getBySel("user-settings-firstName-input").clear().type(updatedValues.firstName);
    cy.getBySel("user-settings-lastName-input").clear().type(updatedValues.lastName);
    cy.getBySel("user-settings-email-input").clear().type(updatedValues.email);
    cy.getBySel("user-settings-phoneNumber-input").clear().type(updatedValues.phoneNumber);

    cy.getBySel("user-settings-submit").should("not.be.disabled").click();

    cy.wait("@updateUser").its("response.statusCode").should("equal", 204);

    cy.reload();

    cy.getBySel("user-settings-firstName-input").should("have.value", updatedValues.firstName);
    cy.getBySel("user-settings-lastName-input").should("have.value", updatedValues.lastName);
    cy.getBySel("user-settings-email-input").should("have.value", updatedValues.email);
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", updatedValues.phoneNumber);
  });
});
