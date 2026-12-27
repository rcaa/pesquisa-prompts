describe("User Settings", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.loginByApi("Edgar9");
    cy.visit("/user/settings");
  });

  it("should render the user settings form with initial user details", () => {
    cy.database("find", "users", { username: "Edgar9" }).then((user: any) => {
      cy.getBySel("user-settings-form").should("be.visible");
      cy.getBySel("user-settings-firstName-input").should("have.value", user.firstName);
      cy.getBySel("user-settings-lastName-input").should("have.value", user.lastName);
      cy.getBySel("user-settings-email-input").should("have.value", user.email);
      cy.getBySel("user-settings-phoneNumber-input").should("have.value", user.phoneNumber);
    });
  });

  it("should display validation errors for required fields when cleared", () => {
    cy.getBySel("user-settings-firstName-input").clear().blur();
    cy.contains("Enter a first name").should("be.visible");

    cy.getBySel("user-settings-lastName-input").clear().blur();
    cy.contains("Enter a last name").should("be.visible");

    cy.getBySel("user-settings-email-input").clear().blur();
    cy.contains("Enter an email address").should("be.visible");

    cy.getBySel("user-settings-phoneNumber-input").clear().blur();
    cy.contains("Enter a phone number").should("be.visible");
  });

  it("should display validation error for invalid email format", () => {
    cy.getBySel("user-settings-email-input").clear().type("invalidemail").blur();
    cy.contains("Must contain a valid email address").should("be.visible");
  });

  it("should display validation error for invalid phone number format", () => {
    cy.getBySel("user-settings-phoneNumber-input").clear().type("abc-12345").blur();
    cy.contains("Phone number is not valid").should("be.visible");
  });

  it("should disable submit button when form fields are invalid", () => {
    cy.getBySel("user-settings-firstName-input").clear();
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("should successfully update user profile details", () => {
    cy.server();
    cy.route("PATCH", "/users/*").as("updateUser");

    const updatedFirstName = "UpdatedFirstName";
    const updatedLastName = "UpdatedLastName";
    const updatedEmail = "updated.email@example.com";
    const updatedPhone = "555-432-1098";

    cy.getBySel("user-settings-firstName-input").clear().type(updatedFirstName);
    cy.getBySel("user-settings-lastName-input").clear().type(updatedLastName);
    cy.getBySel("user-settings-email-input").clear().type(updatedEmail);
    cy.getBySel("user-settings-phoneNumber-input").clear().type(updatedPhone);

    cy.getBySel("user-settings-submit").should("not.be.disabled").click();

    cy.wait("@updateUser").its("status").should("eq", 204);

    cy.reload();

    cy.getBySel("user-settings-firstName-input").should("have.value", updatedFirstName);
    cy.getBySel("user-settings-lastName-input").should("have.value", updatedLastName);
    cy.getBySel("user-settings-email-input").should("have.value", updatedEmail);
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", updatedPhone);
  });
});
